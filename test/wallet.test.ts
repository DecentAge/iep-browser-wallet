import { describe, expect, it } from 'vitest';
import { Wallet, type Storage } from '../src/background/wallet';
import type { EncryptedVault } from '../src/background/vault';
import { keySeedFromPassphrase, accountIdFromPublicKey, publicKeyFromSeed } from '../src/crypto/nxt';

const M = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

function memoryStorage() {
  const areas = { local: new Map<string, unknown>(), session: new Map<string, unknown>() };
  const store: Storage = {
    async get(a, k) { return structuredClone(areas[a].get(k)) as never; },
    async set(a, k, v) { areas[a].set(k, structuredClone(v)); },
    async remove(a, k) { areas[a].delete(k); },
  };
  return { store, areas };
}

const newWallet = () => {
  const m = memoryStorage();
  return { ...m, wallet: new Wallet(m.store, 1000) };
};

describe('wallet', () => {
  it('create -> lock -> unlock keeps the accounts; wrong password fails', async () => {
    const { wallet } = newWallet();
    await wallet.create(M, 'correct horse');
    await wallet.addAccount('Savings');
    const before = (await wallet.state()).accounts;
    expect(before.map((a) => a.index)).toEqual([0, 1]);
    await wallet.lock();
    expect(await wallet.state()).toMatchObject({ initialized: true, unlocked: false, accounts: [] });
    await expect(wallet.unlock('wrong password')).rejects.toThrow('wrong password');
    await wallet.unlock('correct horse');
    expect((await wallet.state()).accounts).toEqual(before);
  });

  it('restoring the mnemonic yields the same accounts', async () => {
    const a = newWallet();
    await a.wallet.create(M, 'password-a');
    await a.wallet.addAccount();
    await a.wallet.addAccount();
    const b = newWallet();
    await b.wallet.create(` ${M.toUpperCase()} `, 'password-b');
    await b.wallet.addAccount();
    await b.wallet.addAccount();
    const ids = async (w: Wallet) => (await w.state()).accounts.map((x) => x.rs);
    expect(await ids(b.wallet)).toEqual(await ids(a.wallet));
  });

  it('stores no secret in plaintext at rest', async () => {
    const { wallet, areas } = newWallet();
    await wallet.create(M, 'correct horse');
    await wallet.importPassphrase('my old passphrase');
    const raw = JSON.stringify([...areas.local.values()]);
    expect(raw).not.toContain('abandon');
    expect(raw).not.toContain('my old passphrase');
    expect((areas.local.get('vault') as EncryptedVault).kdf.iterations).toBe(1000);
  });

  it('imported passphrase accounts use SHA256(passphrase) and are not duplicated', async () => {
    const { wallet } = newWallet();
    await wallet.create(M, 'correct horse');
    const acc = await wallet.importPassphrase('Grüezi mitenand – äöü €');
    expect(acc.kind).toBe('imported');
    expect(acc.id).toBe(accountIdFromPublicKey(publicKeyFromSeed(keySeedFromPassphrase('Grüezi mitenand – äöü €'))).toString());
    await expect(wallet.importPassphrase('Grüezi mitenand – äöü €')).rejects.toThrow('already');
    const seed = await wallet.keySeed(acc.id);
    expect(seed).toEqual(keySeedFromPassphrase('Grüezi mitenand – äöü €'));
  });

  it('changes after a service worker restart need no password', async () => {
    const m = memoryStorage();
    await new Wallet(m.store, 1000).create(M, 'correct horse');
    const restarted = new Wallet(m.store, 1000);
    await restarted.addAccount('After restart');
    await restarted.lock();
    await restarted.unlock('correct horse');
    expect((await restarted.state()).accounts.map((a) => a.name)).toEqual(['Account 1', 'After restart']);
  });

  it('rejects a weak password, an invalid mnemonic and a second wallet', async () => {
    const { wallet } = newWallet();
    await expect(wallet.create(M, 'short')).rejects.toThrow('password');
    await expect(wallet.create(M.replace('about', 'abandon'), 'correct horse')).rejects.toThrow('recovery phrase');
    await wallet.create(M, 'correct horse');
    await expect(wallet.create(M, 'correct horse')).rejects.toThrow('already exists');
    expect(await wallet.revealMnemonic('correct horse')).toBe(M);
    await expect(wallet.revealMnemonic('nope nope nope')).rejects.toThrow('wrong password');
  });
});
