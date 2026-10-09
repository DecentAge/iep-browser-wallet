import { describe, expect, it } from 'vitest';
import nodeVectors from './vectors/node-crypto.json';
import canonical from './vectors/node-canonical.json';
import { fromHex, toHex } from '../src/crypto/bytes';
import {
  accountIdFromPublicKey,
  accountRS,
  isCanonicalPublicKey,
  isCanonicalSignature,
  keySeedFromPassphrase,
  publicKeyFromSeed,
  sign,
  verify,
} from '../src/crypto/nxt';
import { rsDecode } from '../src/crypto/reedSolomon';
import { deriveKeySeed, isValidMnemonic, newMnemonic, slip10Ed25519 } from '../src/crypto/hd';

// Vectors produced by xin.crypto.Crypto of iep-node (test/vectors/generator).
describe('IEP crypto matches iep-node', () => {
  for (const v of nodeVectors) {
    const label = `${v.kind} "${v.input.slice(0, 24)}" msg ${v.message.length / 2}B`;
    it(label, () => {
      const seed = v.kind === 'passphrase' ? keySeedFromPassphrase(v.input) : fromHex(v.input);
      expect(toHex(seed)).toBe(v.keySeed);
      const pub = publicKeyFromSeed(seed);
      expect(toHex(pub)).toBe(v.publicKey);
      expect(accountIdFromPublicKey(pub).toString()).toBe(v.accountId);
      expect(accountRS(BigInt(v.accountId))).toBe(v.accountRS);
      expect(rsDecode(v.accountRS)?.toString()).toBe(v.accountId);
      const sig = sign(fromHex(v.message), seed);
      expect(toHex(sig)).toBe(v.signature);
      expect(verify(sig, fromHex(v.message), pub)).toBe(true);
    });
  }

  it('rejects a signature over another message or by another key', () => {
    const v = nodeVectors[1];
    const sig = fromHex(v.signature);
    expect(verify(sig, fromHex('00'), fromHex(v.publicKey))).toBe(false);
    expect(verify(sig, fromHex(v.message), fromHex(nodeVectors[4].publicKey))).toBe(false);
  });

  it('canonical public keys and signatures as Curve25519.isCanonical*', () => {
    for (const [hex, ok] of canonical.publicKeys) expect(isCanonicalPublicKey(fromHex(hex as string))).toBe(ok);
    for (const [hex, ok] of canonical.signatures) {
      const sig = new Uint8Array(64);
      sig.set(fromHex(hex as string));
      expect(isCanonicalSignature(sig)).toBe(ok);
    }
  });

  it('rejects malformed Reed-Solomon addresses', () => {
    const rs = nodeVectors[0].accountRS;
    expect(rsDecode(rs.slice(0, -1) + (rs.endsWith('2') ? '3' : '2'))).toBeNull();
    expect(rsDecode('XIN-2222')).toBeNull();
  });
});

// SLIP-0010 test vector 1 (ed25519), seed 000102030405060708090a0b0c0d0e0f.
describe('SLIP-0010 ed25519', () => {
  const seed = fromHex('000102030405060708090a0b0c0d0e0f');
  it.each([
    [[], '2b4be7f19ee27bbf30c667b642d5f4aa69fd169872f8fc3059c08ebae2eb19e7'],
    [[0], '68e0fe46dfb67e368c75379acec591dad19df3cde26e63b93a8e704f1dade7a3'],
    [[0, 1], 'b1d0bad404bf35da785a64ca1ac54b2617211d2777696fbffaf208f746ae84f2'],
    [[0, 1, 2], '92a5b23c0b8a99e37d07df3fb9966917f5d06e02ddbd909c7e184371463e9fc9'],
  ])('m/%j', (path, key) => {
    expect(toHex(slip10Ed25519(seed, path as number[]))).toBe(key);
  });
});

describe('mnemonic accounts', () => {
  const m = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
  it('derives distinct, stable accounts', () => {
    const a0 = deriveKeySeed(m, 0);
    const a1 = deriveKeySeed(m, 1);
    expect(toHex(a0)).not.toBe(toHex(a1));
    expect(toHex(deriveKeySeed(`  ${m.toUpperCase()} `, 0))).toBe(toHex(a0));
  });
  it('generates valid 12-word mnemonics', () => {
    const n = newMnemonic();
    expect(n.split(' ')).toHaveLength(12);
    expect(isValidMnemonic(n)).toBe(true);
    expect(isValidMnemonic(m.replace('about', 'abandon'))).toBe(false);
  });
});
