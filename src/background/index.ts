import type { Request, Response } from '../shared/messages';
import { Wallet, type Storage } from './wallet';

const AUTO_LOCK_MINUTES = 15;
const AUTO_LOCK = 'auto-lock';

const chromeStorage: Storage = {
  async get<T>(area: 'local' | 'session', key: string) {
    return (await chrome.storage[area].get(key))[key] as T | undefined;
  },
  set: (area, key, value) => chrome.storage[area].set({ [key]: value }),
  remove: (area, key) => chrome.storage[area].remove(key),
};

const wallet = new Wallet(chromeStorage);

async function handle(req: Request): Promise<unknown> {
  switch (req.type) {
    case 'getState': return wallet.state();
    case 'generateMnemonic': return wallet.generateMnemonic();
    case 'createWallet': return wallet.create(req.mnemonic, req.password);
    case 'unlock': return wallet.unlock(req.password);
    case 'lock': return wallet.lock();
    case 'addAccount': return wallet.addAccount(req.name);
    case 'importPassphrase': return wallet.importPassphrase(req.passphrase, req.name);
    case 'renameAccount': return wallet.rename(req.id, req.name);
    case 'selectAccount': return wallet.select(req.id);
    case 'setNetwork': return wallet.setNetwork(req.network);
    case 'revealMnemonic': return wallet.revealMnemonic(req.password);
    case 'resetWallet': return wallet.reset();
  }
}

// Only the extension's own pages; web pages will talk to a separate provider API.
const fromExtensionPage = (sender: chrome.runtime.MessageSender) =>
  sender.id === chrome.runtime.id && (sender.url ?? '').startsWith(`chrome-extension://${chrome.runtime.id}/`);

chrome.runtime.onMessage.addListener((req: Request, sender, sendResponse: (r: Response) => void) => {
  if (!fromExtensionPage(sender)) return false;
  chrome.alarms.create(AUTO_LOCK, { delayInMinutes: AUTO_LOCK_MINUTES });
  handle(req).then(
    (result) => sendResponse({ ok: true, result }),
    (e: unknown) => sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) }),
  );
  return true;
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === AUTO_LOCK) void wallet.lock();
});
