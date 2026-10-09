// Encrypted wallet at rest: password -> PBKDF2-SHA256 -> AES-256-GCM.
// Secrets (mnemonic, imported passphrases) exist in plaintext only inside the
// background, never in a popup or page.
export type AccountKind = 'derived' | 'imported';

export interface VaultAccount {
  id: string; // account id (unsigned 64-bit, decimal)
  rs: string;
  publicKey: string; // hex
  name: string;
  kind: AccountKind;
  index?: number; // derived: m/44'/coin'/index'
  passphrase?: string; // imported only
}

export interface VaultData {
  mnemonic: string;
  nextIndex: number;
  accounts: VaultAccount[];
}

export interface EncryptedVault {
  version: 1;
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string };
  iv: string;
  ciphertext: string;
}

export const PBKDF2_ITERATIONS = 600_000;

export const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
export const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export type Kdf = EncryptedVault['kdf'];

export function newKdf(iterations = PBKDF2_ITERATIONS): Kdf {
  return { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: b64(crypto.getRandomValues(new Uint8Array(16))) };
}

/** AES-256 key bytes of the password; kept in session storage while unlocked. */
export async function deriveKeyBytes(password: string, kdf: Kdf): Promise<Uint8Array> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(kdf.salt), iterations: kdf.iterations }, base, 256);
  return new Uint8Array(bits);
}

const aesKey = (key: Uint8Array) => crypto.subtle.importKey('raw', new Uint8Array(key), 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function encryptVault(data: VaultData, key: Uint8Array, kdf: Kdf): Promise<EncryptedVault> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(key), new TextEncoder().encode(JSON.stringify(data)));
  return { version: 1, kdf, iv: b64(iv), ciphertext: b64(new Uint8Array(ct)) };
}

export class WrongPasswordError extends Error {
  constructor() {
    super('wrong password');
  }
}

export async function decryptVault(vault: EncryptedVault, key: Uint8Array): Promise<VaultData> {
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.iv) }, await aesKey(key), unb64(vault.ciphertext));
    return JSON.parse(new TextDecoder().decode(pt));
  } catch {
    throw new WrongPasswordError();
  }
}
