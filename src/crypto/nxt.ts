// IEP (NXT) account cryptography: Curve25519 keys from a 32-byte key seed and
// the KCDSA-like signature of xin.crypto.Crypto. A passphrase account's key seed
// is SHA256(UTF-8 passphrase); a derived account's key seed is its SLIP-0010 key.
import { sha256 } from '@noble/hashes/sha2.js';
import { concat, equal, leToBigInt } from './bytes';
import { curve25519 } from './curve25519';
import { rsEncode } from './reedSolomon';

const P = (1n << 255n) - 19n;
const ORDER = (1n << 252n) + 27742317777372353535851937790883648493n;

export function keySeedFromPassphrase(passphrase: string): Uint8Array {
  return sha256(new TextEncoder().encode(passphrase));
}

export function publicKeyFromSeed(keySeed: Uint8Array): Uint8Array {
  return Uint8Array.from(curve25519.keygen(Array.from(keySeed)).p);
}

export function sign(message: Uint8Array, keySeed: Uint8Array): Uint8Array {
  const s = curve25519.keygen(Array.from(keySeed)).s;
  const m = sha256(message);
  const x = Array.from(sha256(concat(m, s)));
  // keygen clamps x in place; sign must use the clamped x, as in Java
  const Y = curve25519.keygen(x).p;
  const h = sha256(concat(m, Y));
  const v = curve25519.sign(Array.from(h), x, s);
  if (!v) throw new Error('signature failed, retry with another message');
  return concat(v.map((b: number) => b & 0xff), h);
}

export function isCanonicalPublicKey(publicKey: Uint8Array): boolean {
  return publicKey.length === 32 && leToBigInt(publicKey) < P;
}

export function isCanonicalSignature(signature: Uint8Array): boolean {
  return signature.length === 64 && leToBigInt(signature.subarray(0, 32)) < ORDER;
}

/** Crypto.verify(signature, message, publicKey, enforceCanonical = true) */
export function verify(signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean {
  if (!isCanonicalSignature(signature) || !isCanonicalPublicKey(publicKey)) return false;
  const v = Array.from(signature.subarray(0, 32));
  const h = signature.subarray(32);
  const Y = curve25519.verify(v, Array.from(h), Array.from(publicKey));
  const h2 = sha256(concat(sha256(message), Y.map((b: number) => b & 0xff)));
  return equal(h, h2);
}

/** Convert.fullHashToId(SHA256(publicKey)): first 8 bytes, little-endian, unsigned. */
export function accountIdFromPublicKey(publicKey: Uint8Array): bigint {
  return leToBigInt(sha256(publicKey).subarray(0, 8));
}

export function accountRS(id: bigint): string {
  return 'XIN-' + rsEncode(id);
}
