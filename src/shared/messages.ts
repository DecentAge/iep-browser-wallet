// Popup <-> background protocol. The later window.iep provider is another
// client of the same background; it will get its own, narrower request set.
import type { NetworkId } from './networks';

export interface PublicAccount {
  id: string;
  rs: string;
  publicKey: string;
  name: string;
  kind: 'derived' | 'imported';
  index?: number;
}

export interface WalletState {
  initialized: boolean;
  unlocked: boolean;
  network: NetworkId;
  accounts: PublicAccount[];
  selected?: string;
}

export type Request =
  | { type: 'getState' }
  | { type: 'generateMnemonic' }
  | { type: 'createWallet'; mnemonic: string; password: string }
  | { type: 'unlock'; password: string }
  | { type: 'lock' }
  | { type: 'addAccount'; name?: string }
  | { type: 'importPassphrase'; passphrase: string; name?: string }
  | { type: 'renameAccount'; id: string; name: string }
  | { type: 'selectAccount'; id: string }
  | { type: 'setNetwork'; network: NetworkId }
  | { type: 'revealMnemonic'; password: string }
  | { type: 'resetWallet' };

export type Response<T = unknown> = { ok: true; result: T } | { ok: false; error: string };
