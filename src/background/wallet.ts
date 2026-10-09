// Wallet service of the background. The encrypted vault lives in
// chrome.storage.local; while unlocked, the decrypted vault and its AES key live
// in chrome.storage.session (memory only, survives service worker restarts).
import { toHex } from '../crypto/bytes';
import { deriveKeySeed, isValidMnemonic, newMnemonic, normalizeMnemonic } from '../crypto/hd';
import { accountIdFromPublicKey, accountRS, keySeedFromPassphrase, publicKeyFromSeed } from '../crypto/nxt';
import { DEFAULT_NETWORK, NETWORKS, type NetworkId } from '../shared/networks';
import type { PublicAccount, WalletState } from '../shared/messages';
import { b64, decryptVault, deriveKeyBytes, encryptVault, newKdf, unb64, type EncryptedVault, type VaultAccount, type VaultData } from './vault';

export interface Storage {
  get<T>(area: 'local' | 'session', key: string): Promise<T | undefined>;
  set(area: 'local' | 'session', key: string, value: unknown): Promise<void>;
  remove(area: 'local' | 'session', key: string): Promise<void>;
}

const VAULT = 'vault';
const UNLOCKED = 'unlocked';
const SETTINGS = 'settings';
export const MIN_PASSWORD_LENGTH = 8;

interface Session {
  data: VaultData;
  key: string; // AES key, base64
}

interface Settings {
  network: NetworkId;
  selected?: string;
}

function makeAccount(keySeed: Uint8Array, name: string, kind: VaultAccount['kind'], extra: Partial<VaultAccount>): VaultAccount {
  const pub = publicKeyFromSeed(keySeed);
  const id = accountIdFromPublicKey(pub);
  return { id: id.toString(), rs: accountRS(id), publicKey: toHex(pub), name, kind, ...extra };
}

const toPublic = ({ id, rs, publicKey, name, kind, index }: VaultAccount): PublicAccount => ({ id, rs, publicKey, name, kind, index });

export class Wallet {
  constructor(
    private store: Storage,
    private iterations?: number,
  ) {}

  private async session(): Promise<Session> {
    const s = await this.store.get<Session>('session', UNLOCKED);
    if (!s) throw new Error('wallet is locked');
    return s;
  }

  private async settings(): Promise<Settings> {
    return (await this.store.get<Settings>('local', SETTINGS)) ?? { network: DEFAULT_NETWORK };
  }

  private async unlockedData(): Promise<VaultData> {
    return (await this.session()).data;
  }

  /** Re-encrypt a changed vault with the session key (same salt, new IV). */
  private async save(data: VaultData): Promise<void> {
    const { key } = await this.session();
    const vault = (await this.store.get<EncryptedVault>('local', VAULT))!;
    await this.store.set('local', VAULT, await encryptVault(data, unb64(key), vault.kdf));
    await this.store.set('session', UNLOCKED, { data, key });
  }

  async state(): Promise<WalletState> {
    const vault = await this.store.get<EncryptedVault>('local', VAULT);
    const session = await this.store.get<Session>('session', UNLOCKED);
    const s = await this.settings();
    const accounts = session ? session.data.accounts.map(toPublic) : [];
    const selected = accounts.find((a) => a.id === s.selected)?.id ?? accounts[0]?.id;
    return { initialized: !!vault, unlocked: !!session, network: s.network, accounts, selected };
  }

  generateMnemonic(): string {
    return newMnemonic();
  }

  async create(mnemonic: string, password: string): Promise<void> {
    if (await this.store.get('local', VAULT)) throw new Error('a wallet already exists');
    if (!isValidMnemonic(mnemonic)) throw new Error('invalid recovery phrase');
    if (password.length < MIN_PASSWORD_LENGTH) throw new Error(`password needs at least ${MIN_PASSWORD_LENGTH} characters`);
    const m = normalizeMnemonic(mnemonic);
    const first = makeAccount(deriveKeySeed(m, 0), 'Account 1', 'derived', { index: 0 });
    const data: VaultData = { mnemonic: m, nextIndex: 1, accounts: [first] };
    const kdf = newKdf(this.iterations);
    const key = await deriveKeyBytes(password, kdf);
    await this.store.set('local', VAULT, await encryptVault(data, key, kdf));
    await this.store.set('session', UNLOCKED, { data, key: b64(key) });
    await this.store.set('local', SETTINGS, { ...(await this.settings()), selected: first.id });
  }

  async unlock(password: string): Promise<void> {
    const vault = await this.store.get<EncryptedVault>('local', VAULT);
    if (!vault) throw new Error('no wallet');
    const key = await deriveKeyBytes(password, vault.kdf);
    const data = await decryptVault(vault, key);
    await this.store.set('session', UNLOCKED, { data, key: b64(key) });
  }

  async lock(): Promise<void> {
    await this.store.remove('session', UNLOCKED);
  }

  async addAccount(name?: string): Promise<PublicAccount> {
    const data = await this.unlockedData();
    const index = data.nextIndex;
    const acc = makeAccount(deriveKeySeed(data.mnemonic, index), name || `Account ${data.accounts.length + 1}`, 'derived', { index });
    await this.save({ ...data, nextIndex: index + 1, accounts: [...data.accounts, acc] });
    return toPublic(acc);
  }

  async importPassphrase(passphrase: string, name?: string): Promise<PublicAccount> {
    if (!passphrase) throw new Error('empty passphrase');
    const data = await this.unlockedData();
    const acc = makeAccount(keySeedFromPassphrase(passphrase), name || `Imported ${data.accounts.filter((a) => a.kind === 'imported').length + 1}`, 'imported', { passphrase });
    if (data.accounts.some((a) => a.id === acc.id)) throw new Error('this account is already in the wallet');
    await this.save({ ...data, accounts: [...data.accounts, acc] });
    return toPublic(acc);
  }

  async rename(id: string, name: string): Promise<void> {
    const data = await this.unlockedData();
    if (!data.accounts.some((a) => a.id === id)) throw new Error('unknown account');
    await this.save({ ...data, accounts: data.accounts.map((a) => (a.id === id ? { ...a, name: name.trim() || a.name } : a)) });
  }

  async select(id: string): Promise<void> {
    const data = await this.unlockedData();
    if (!data.accounts.some((a) => a.id === id)) throw new Error('unknown account');
    await this.store.set('local', SETTINGS, { ...(await this.settings()), selected: id });
  }

  async setNetwork(network: NetworkId): Promise<void> {
    if (!NETWORKS[network]) throw new Error('unknown network');
    await this.store.set('local', SETTINGS, { ...(await this.settings()), network });
  }

  async revealMnemonic(password: string): Promise<string> {
    const vault = await this.store.get<EncryptedVault>('local', VAULT);
    if (!vault) throw new Error('no wallet');
    return (await decryptVault(vault, await deriveKeyBytes(password, vault.kdf))).mnemonic;
  }

  /** Key seed of an unlocked account; never leaves the background. */
  async keySeed(id: string): Promise<Uint8Array> {
    const acc = (await this.unlockedData()).accounts.find((a) => a.id === id);
    if (!acc) throw new Error('unknown account');
    if (acc.kind === 'imported') return keySeedFromPassphrase(acc.passphrase!);
    return deriveKeySeed((await this.unlockedData()).mnemonic, acc.index!);
  }

  async reset(): Promise<void> {
    await this.store.remove('session', UNLOCKED);
    await this.store.remove('local', VAULT);
    await this.store.remove('local', SETTINGS);
  }
}
