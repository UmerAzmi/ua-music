import type { Song, VaultFile } from '../types/music';

const VAULT_JWK_STORAGE = 'ua_vault_jwk';

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes as Uint8Array<ArrayBuffer>;
}

export async function fetchVault(): Promise<VaultFile | null> {
  const res = await fetch('./library.vault', { cache: 'no-cache' });
  if (!res.ok) return null;
  return (await res.json()) as VaultFile;
}

export async function deriveVaultKey(
  passphrase: string,
  saltBytes: Uint8Array<ArrayBuffer>,
  iterations: number,
  extractable = true
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    extractable,
    ['decrypt']
  );
}

export async function decryptVaultWithKey(
  vault: VaultFile,
  aesKey: CryptoKey
): Promise<Song[]> {
  const iv = b64ToBytes(vault.iv);
  const ciphertext = b64ToBytes(vault.data);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext
  );
  const parsed = JSON.parse(new TextDecoder().decode(plainBuffer));
  return Array.isArray(parsed) ? parsed : (parsed.songs || []);
}

export async function tryAutoUnlockVault(vault: VaultFile): Promise<Song[] | null> {
  const savedJwk = localStorage.getItem(VAULT_JWK_STORAGE);
  if (!savedJwk || !window.crypto?.subtle) return null;
  try {
    const jwk = JSON.parse(savedJwk) as JsonWebKey;
    const aesKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    return await decryptVaultWithKey(vault, aesKey);
  } catch {
    localStorage.removeItem(VAULT_JWK_STORAGE);
    return null;
  }
}

async function unwrapMultiUserKey(
  vault: VaultFile,
  passphrase: string,
  extractable: boolean
): Promise<CryptoKey | null> {
  const slots = vault.keys || [];
  const iterations = vault.iter || 250_000;

  for (const slot of slots) {
    try {
      const kek = await deriveVaultKey(
        passphrase,
        b64ToBytes(slot.salt),
        iterations,
        false
      );
      const rawDek = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: b64ToBytes(slot.iv) },
        kek,
        b64ToBytes(slot.wrappedKey)
      );
      return await crypto.subtle.importKey(
        'raw',
        rawDek,
        { name: 'AES-GCM', length: 256 },
        extractable,
        ['decrypt']
      );
    } catch {
      // Passphrase did not match this slot; try next slot
    }
  }
  return null;
}

export async function unlockVaultWithPassphrase(
  vault: VaultFile,
  passphrase: string,
  rememberDevice: boolean
): Promise<Song[]> {
  if (!window.crypto?.subtle) {
    throw new Error('Web Crypto requires HTTPS or localhost.');
  }

  let aesKey: CryptoKey | null = null;

  if (vault.v >= 2 && Array.isArray(vault.keys) && vault.keys.length > 0) {
    aesKey = await unwrapMultiUserKey(vault, passphrase, rememberDevice);
    if (!aesKey) {
      throw new Error('Incorrect passphrase.');
    }
  } else {
    if (!vault.salt) {
      throw new Error('Corrupt vault header.');
    }
    const salt = b64ToBytes(vault.salt);
    aesKey = await deriveVaultKey(passphrase, salt, vault.iter || 250_000, rememberDevice);
  }

  const songs = await decryptVaultWithKey(vault, aesKey);

  if (rememberDevice) {
    const exported = await crypto.subtle.exportKey('jwk', aesKey);
    localStorage.setItem(VAULT_JWK_STORAGE, JSON.stringify(exported));
  } else {
    localStorage.removeItem(VAULT_JWK_STORAGE);
  }

  return songs;
}

export interface VaultEditorSession {
  vault: VaultFile;
  songs: Song[];
  aesKey: CryptoKey;
  slotId: string;
  rootFormat: 'array' | 'object';
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function decryptVaultRaw(
  vault: VaultFile,
  aesKey: CryptoKey
): Promise<{ songs: Song[]; rootFormat: 'array' | 'object' }> {
  const iv = b64ToBytes(vault.iv);
  const ciphertext = b64ToBytes(vault.data);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext
  );
  const parsed = JSON.parse(new TextDecoder().decode(plainBuffer));
  if (Array.isArray(parsed)) {
    return { songs: parsed as Song[], rootFormat: 'array' };
  }
  return { songs: (parsed.songs || []) as Song[], rootFormat: 'object' };
}

/**
 * Unlock the vault strictly for editing via the main (owner) passphrase.
 * Never reads or writes remembered device keys so other user slots cannot access #edit.
 */
export async function unlockVaultForEditing(
  vault: VaultFile,
  passphrase: string
): Promise<VaultEditorSession> {
  if (!window.crypto?.subtle) {
    throw new Error('Web Crypto requires HTTPS or localhost.');
  }

  let matchedKey: CryptoKey | null = null;
  let matchedSlotId = 'owner';

  if (vault.v >= 2 && Array.isArray(vault.keys) && vault.keys.length > 0) {
    const iterations = vault.iter || 250_000;
    for (const slot of vault.keys) {
      try {
        const kek = await deriveVaultKey(
          passphrase,
          b64ToBytes(slot.salt),
          iterations,
          false
        );
        const rawDek = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: b64ToBytes(slot.iv) },
          kek,
          b64ToBytes(slot.wrappedKey)
        );
        if (slot.id.toLowerCase() !== 'owner') {
          throw new Error('OWNER_ONLY');
        }
        matchedKey = await crypto.subtle.importKey(
          'raw',
          rawDek,
          { name: 'AES-GCM', length: 256 },
          false,
          ['decrypt', 'encrypt']
        );
        matchedSlotId = slot.id;
        break;
      } catch (err) {
        if (err instanceof Error && err.message === 'OWNER_ONLY') {
          throw new Error('Owner passphrase required. Only the main password can access Vault Studio.');
        }
      }
    }
    if (!matchedKey) {
      throw new Error('Incorrect owner passphrase.');
    }
  } else {
    if (!vault.salt) {
      throw new Error('Corrupt vault header.');
    }
    const baseKey = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(passphrase),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    matchedKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: b64ToBytes(vault.salt),
        iterations: vault.iter || 250_000,
        hash: 'SHA-256',
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt', 'encrypt']
    );
  }

  const { songs, rootFormat } = await decryptVaultRaw(vault, matchedKey);
  return {
    vault,
    songs,
    aesKey: matchedKey,
    slotId: matchedSlotId,
    rootFormat,
  };
}

/**
 * Re-encrypt an updated song list using the exact same DEK while preserving
 * every existing password slot (owner, friend, etc.) byte-for-byte.
 */
export async function reencryptVaultFile(
  session: VaultEditorSession,
  updatedSongs: Song[]
): Promise<VaultFile> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const payload =
    session.rootFormat === 'array' ? updatedSongs : { songs: updatedSongs };
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    session.aesKey,
    plaintext
  );
  return {
    ...session.vault,
    iv: bytesToB64(iv),
    data: bytesToB64(new Uint8Array(cipherBuffer)),
  };
}

export function clearRememberedVaultKey(): void {
  localStorage.removeItem(VAULT_JWK_STORAGE);
}
