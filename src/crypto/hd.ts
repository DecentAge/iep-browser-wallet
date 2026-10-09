// BIP39 mnemonic -> SLIP-0010 (ed25519 curve constant, hardened only) -> one
// 32-byte key seed per account. FROZEN: changing the path or the curve constant
// changes every derived account.
import { hmac } from '@noble/hashes/hmac.js';
import { sha512 } from '@noble/hashes/sha2.js';
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

/** Not registered in SLIP-0044; chosen for IEP and frozen. */
export const IEP_COIN_TYPE = 5269;
export const derivationPath = (index: number) => `m/44'/${IEP_COIN_TYPE}'/${index}'`;

const HARDENED = 0x80000000;

export function newMnemonic(): string {
  return generateMnemonic(wordlist, 128);
}

export function isValidMnemonic(mnemonic: string): boolean {
  return validateMnemonic(normalizeMnemonic(mnemonic), wordlist);
}

export function normalizeMnemonic(mnemonic: string): string {
  return mnemonic.trim().toLowerCase().split(/\s+/).join(' ');
}

function ser32(i: number): Uint8Array {
  return new Uint8Array([(i >>> 24) & 0xff, (i >>> 16) & 0xff, (i >>> 8) & 0xff, i & 0xff]);
}

/** SLIP-0010 ed25519 private key of a BIP39 seed along hardened indices. */
export function slip10Ed25519(seed: Uint8Array, path: number[]): Uint8Array {
  let I = hmac(sha512, new TextEncoder().encode('ed25519 seed'), seed);
  let key = I.slice(0, 32);
  let chain = I.slice(32);
  for (const n of path) {
    const data = new Uint8Array(37);
    data.set(key, 1);
    data.set(ser32((n | HARDENED) >>> 0), 33);
    I = hmac(sha512, chain, data);
    key = I.slice(0, 32);
    chain = I.slice(32);
  }
  return key;
}

/** Key seed of account `index`: m/44'/coin'/index', no BIP39 passphrase. */
export function deriveKeySeed(mnemonic: string, index: number): Uint8Array {
  if (!Number.isInteger(index) || index < 0 || index >= HARDENED) throw new Error('invalid account index');
  return slip10Ed25519(mnemonicToSeedSync(normalizeMnemonic(mnemonic)), [44, IEP_COIN_TYPE, index]);
}
