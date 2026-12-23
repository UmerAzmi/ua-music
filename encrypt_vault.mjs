#!/usr/bin/env node
/**
 * encrypt_vault.mjs
 * Encrypts local library.json into library.vault using PBKDF2-SHA256 + AES-256-GCM.
 * Uses only Node.js built-in modules (zero dependencies).
 *
 * Usage:
 *   node encrypt_vault.mjs "your-secret-passphrase"
 *   node encrypt_vault.mjs   (prompts interactively)
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';

const ITERATIONS = 250_000;
const ROOT = process.cwd();
const INPUT_PATH = path.join(ROOT, 'library.json');
const OUTPUT_PATH = path.join(ROOT, 'public', 'library.vault');

function askHidden(prompt) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  if (!fs.existsSync(INPUT_PATH)) {
    console.error(`Error: ${INPUT_PATH} not found.`);
    process.exit(1);
  }

  let passphrase = process.argv[2] || process.env.UA_VAULT_PASSPHRASE || '';
  if (!passphrase) {
    passphrase = await askHidden('Enter passphrase to encrypt library.vault: ');
  }
  if (!passphrase || passphrase.length < 4) {
    console.error('Error: Passphrase must be at least 4 characters.');
    process.exit(1);
  }

  const rawText = fs.readFileSync(INPUT_PATH, 'utf8');
  const parsed = JSON.parse(rawText);
  const compactJson = JSON.stringify(parsed);

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(passphrase, salt, ITERATIONS, 32, 'sha256');

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(compactJson, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const payload = Buffer.concat([encrypted, tag]);

  const vault = {
    v: 1,
    alg: 'PBKDF2-SHA256-AES-256-GCM',
    iter: ITERATIONS,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    data: payload.toString('base64'),
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(vault), 'utf8');
  const songCount = Array.isArray(parsed) ? parsed.length : (parsed.songs?.length || 0);
  const kb = (fs.statSync(OUTPUT_PATH).size / 1024).toFixed(1);
  console.log(`Encrypted ${songCount} songs -> library.vault (${kb} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
