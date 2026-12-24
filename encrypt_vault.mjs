#!/usr/bin/env node
/**
 * encrypt_vault.mjs
 * Encrypts local library.json into public/library.vault using PBKDF2-SHA256 + AES-256-GCM.
 * Supports both single-passphrase vaults and multi-user per-password key wrapping (v2).
 * Uses only Node.js built-in modules (zero dependencies).
 *
 * Commands:
 *   node encrypt_vault.mjs "your-secret-passphrase"
 *   node encrypt_vault.mjs update ["existing-passphrase"]
 *   node encrypt_vault.mjs decrypt [output-json] ["existing-passphrase"]
 *   node encrypt_vault.mjs set "owner:Pass1" "friend:Pass2"
 *   node encrypt_vault.mjs add "friend" "FriendPass" ["ExistingPass"]
 *   node encrypt_vault.mjs remove "friend"
 *   node encrypt_vault.mjs list
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';

const ITERATIONS = 250_000;
const ROOT = process.cwd();
const INPUT_PATH = path.join(ROOT, 'library.json');
const OUTPUT_PATH = path.join(ROOT, 'public', 'library.vault');

function ask(prompt) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function aesGcmEncrypt(keyBytes, plainBuffer) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBytes, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    payload: Buffer.concat([encrypted, tag]).toString('base64'),
  };
}

function aesGcmDecrypt(keyBytes, ivB64, payloadB64) {
  const iv = Buffer.from(ivB64, 'base64');
  const raw = Buffer.from(payloadB64, 'base64');
  if (raw.length < 16) throw new Error('Invalid GCM payload');
  const ciphertext = raw.subarray(0, raw.length - 16);
  const tag = raw.subarray(raw.length - 16);
  const decipher = crypto.createDecipheriv('aes-256-gcm', keyBytes, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function wrapDekForUser(id, passphrase, dek, iterations = ITERATIONS) {
  if (!passphrase || passphrase.length < 4) {
    throw new Error(`Passphrase for "${id}" must be at least 4 characters.`);
  }
  const salt = crypto.randomBytes(16);
  const kek = crypto.pbkdf2Sync(passphrase, salt, iterations, 32, 'sha256');
  const wrapped = aesGcmEncrypt(kek, dek);
  return {
    id,
    salt: salt.toString('base64'),
    iv: wrapped.iv,
    wrappedKey: wrapped.payload,
  };
}

function unwrapExistingDek(vault, passphrase) {
  if (vault.v >= 2 && Array.isArray(vault.keys) && vault.keys.length > 0) {
    const iter = vault.iter || ITERATIONS;
    for (const slot of vault.keys) {
      try {
        const kek = crypto.pbkdf2Sync(
          passphrase,
          Buffer.from(slot.salt, 'base64'),
          iter,
          32,
          'sha256'
        );
        return aesGcmDecrypt(kek, slot.iv, slot.wrappedKey);
      } catch {
        // Try next slot
      }
    }
    return null;
  }

  // Legacy v1 single-key vault
  if (vault.salt) {
    const key = crypto.pbkdf2Sync(
      passphrase,
      Buffer.from(vault.salt, 'base64'),
      vault.iter || ITERATIONS,
      32,
      'sha256'
    );
    // Verify key works against payload before returning null/valid
    aesGcmDecrypt(key, vault.iv, vault.data);
    return key;
  }

  return null;
}

function readLibraryBuffer() {
  if (!fs.existsSync(INPUT_PATH)) {
    console.error(`Error: ${INPUT_PATH} not found.`);
    process.exit(1);
  }
  const parsed = JSON.parse(fs.readFileSync(INPUT_PATH, 'utf8'));
  const compactJson = JSON.stringify(parsed);
  const songCount = Array.isArray(parsed) ? parsed.length : (parsed.songs?.length || 0);
  return { buffer: Buffer.from(compactJson, 'utf8'), songCount };
}

function writeVault(keys, dek, plainBuffer, songCount) {
  const { iv, payload } = aesGcmEncrypt(dek, plainBuffer);
  const vault = {
    v: 2,
    alg: 'PBKDF2-SHA256-AES-256-GCM-KW',
    iter: ITERATIONS,
    keys,
    iv,
    data: payload,
  };
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(vault), 'utf8');
  const kb = (fs.statSync(OUTPUT_PATH).size / 1024).toFixed(1);
  console.log(
    `Encrypted ${songCount} songs -> public/library.vault (${kb} KB, ${keys.length} user slot${keys.length === 1 ? '' : 's'})`
  );
}

async function cmdList() {
  if (!fs.existsSync(OUTPUT_PATH)) {
    console.error('Error: public/library.vault not found.');
    process.exit(1);
  }
  const vault = JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf8'));
  if (vault.v >= 2 && Array.isArray(vault.keys)) {
    console.log(`Vault v${vault.v} (${vault.keys.length} user slot${vault.keys.length === 1 ? '' : 's'}):`);
    for (const k of vault.keys) {
      console.log(`  - ${k.id}`);
    }
  } else {
    console.log('Vault v1 (single passphrase mode, no labeled slots).');
  }
}

async function cmdSet(rawPairs) {
  if (!rawPairs.length) {
    console.error('Usage: node encrypt_vault.mjs set "owner:Pass1" "friend:Pass2"');
    process.exit(1);
  }
  const { buffer, songCount } = readLibraryBuffer();
  const dek = crypto.randomBytes(32);
  const keys = rawPairs.map((pair) => {
    const idx = pair.indexOf(':');
    if (idx <= 0) {
      console.error(`Invalid entry "${pair}". Use "label:passphrase" format.`);
      process.exit(1);
    }
    const id = pair.slice(0, idx).trim();
    const pass = pair.slice(idx + 1);
    return wrapDekForUser(id, pass, dek);
  });
  writeVault(keys, dek, buffer, songCount);
}

async function cmdAdd(label, newPass, existingPassArg) {
  if (!label || !newPass) {
    console.error('Usage: node encrypt_vault.mjs add <label> <new-passphrase> [existing-passphrase]');
    process.exit(1);
  }
  if (!fs.existsSync(OUTPUT_PATH)) {
    console.error('Error: public/library.vault not found. Run `node encrypt_vault.mjs "your-pass"` first.');
    process.exit(1);
  }

  const vault = JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf8'));
  const existingPass = existingPassArg || (await ask('Enter an existing vault passphrase to authorize: '));
  let dek;
  try {
    dek = unwrapExistingDek(vault, existingPass);
  } catch {
    dek = null;
  }
  if (!dek) {
    console.error('Error: Existing passphrase did not match any slot.');
    process.exit(1);
  }

  const existingKeys =
    vault.v >= 2 && Array.isArray(vault.keys)
      ? vault.keys.filter((k) => k.id !== label)
      : [wrapDekForUser('owner', existingPass, dek)];

  existingKeys.push(wrapDekForUser(label, newPass, dek));

  const dataInfo = fs.existsSync(INPUT_PATH)
    ? readLibraryBuffer()
    : { buffer: aesGcmDecrypt(dek, vault.iv, vault.data), songCount: 'existing' };

  writeVault(existingKeys, dek, dataInfo.buffer, dataInfo.songCount);
}

async function cmdRemove(label) {
  if (!label) {
    console.error('Usage: node encrypt_vault.mjs remove <label>');
    process.exit(1);
  }
  if (!fs.existsSync(OUTPUT_PATH)) {
    console.error('Error: public/library.vault not found.');
    process.exit(1);
  }
  const vault = JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf8'));
  if (!(vault.v >= 2 && Array.isArray(vault.keys))) {
    console.error('Vault is v1 single-passphrase format; use `set` instead.');
    process.exit(1);
  }
  const nextKeys = vault.keys.filter((k) => k.id !== label);
  if (nextKeys.length === vault.keys.length) {
    console.error(`No user slot named "${label}" found.`);
    process.exit(1);
  }
  if (nextKeys.length === 0) {
    console.error('Cannot remove the last remaining user slot.');
    process.exit(1);
  }
  vault.keys = nextKeys;
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(vault), 'utf8');
  console.log(`Removed user slot "${label}". Remaining slots: ${nextKeys.map((k) => k.id).join(', ')}`);
  console.log('Note: For complete key rotation after revoking someone, re-run `node encrypt_vault.mjs set ...` with your remaining users.');
}

async function cmdDecrypt(outPathArg, existingPassArg) {
  if (!fs.existsSync(OUTPUT_PATH)) {
    console.error('Error: public/library.vault not found.');
    process.exit(1);
  }
  const vault = JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf8'));
  const existingPass =
    existingPassArg ||
    process.env.UA_VAULT_PASSPHRASE ||
    (await ask('Enter an existing vault passphrase to decrypt: '));
  let dek;
  try {
    dek = unwrapExistingDek(vault, existingPass);
  } catch {
    dek = null;
  }
  if (!dek) {
    console.error('Error: Existing passphrase did not match any slot.');
    process.exit(1);
  }
  const plainBuf = aesGcmDecrypt(dek, vault.iv, vault.data);
  const parsed = JSON.parse(plainBuf.toString('utf8'));
  const dest = outPathArg ? path.resolve(ROOT, outPathArg) : INPUT_PATH;
  fs.writeFileSync(dest, JSON.stringify(parsed, null, 2), 'utf8');
  const count = Array.isArray(parsed) ? parsed.length : (parsed.songs?.length || 0);
  console.log(`Decrypted ${count} songs -> ${path.relative(ROOT, dest)}`);
}

async function cmdUpdate(existingPassArg) {
  if (!fs.existsSync(OUTPUT_PATH)) {
    console.error('Error: public/library.vault not found.');
    process.exit(1);
  }
  const vault = JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf8'));
  const existingPass =
    existingPassArg ||
    process.env.UA_VAULT_PASSPHRASE ||
    (await ask('Enter an existing vault passphrase to update encrypted catalog: '));
  let dek;
  try {
    dek = unwrapExistingDek(vault, existingPass);
  } catch {
    dek = null;
  }
  if (!dek) {
    console.error('Error: Existing passphrase did not match any slot.');
    process.exit(1);
  }
  const { buffer, songCount } = readLibraryBuffer();
  const keys =
    vault.v >= 2 && Array.isArray(vault.keys) && vault.keys.length > 0
      ? vault.keys
      : [wrapDekForUser('owner', existingPass, dek)];
  writeVault(keys, dek, buffer, songCount);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);

  if (cmd === 'list') return cmdList();
  if (cmd === 'set') return cmdSet(rest);
  if (cmd === 'add') return cmdAdd(rest[0], rest[1], rest[2]);
  if (cmd === 'remove') return cmdRemove(rest[0]);
  if (cmd === 'decrypt') return cmdDecrypt(rest[0], rest[1]);
  if (cmd === 'update') return cmdUpdate(rest[0]);

  let passphrase = cmd || process.env.UA_VAULT_PASSPHRASE || '';
  if (!passphrase) {
    passphrase = await ask('Enter owner passphrase to encrypt public/library.vault: ');
  }
  if (!passphrase || passphrase.length < 4) {
    console.error('Error: Passphrase must be at least 4 characters.');
    process.exit(1);
  }

  const { buffer, songCount } = readLibraryBuffer();
  const dek = crypto.randomBytes(32);
  const keys = [wrapDekForUser('owner', passphrase, dek)];
  writeVault(keys, dek, buffer, songCount);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
