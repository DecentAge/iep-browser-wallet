# IEP Wallet (browser extension)

Wallet for Infinity Economics (XIN) as a Chrome extension (Manifest V3); Firefox
follows from the same code base.

## Status

Stage 1: key management. Create a wallet (12-word recovery phrase, confirmed by
the user), restore it, several accounts from one phrase, import of an existing
passphrase (hidden under *Advanced*, with the recommendation to move the funds to
a new account instead), lock/unlock with auto-lock after 15 minutes, network
selection (mainnet, testnet, local devnet).

Next: balances and assets per account (stage 2), sending XIN and assets, issuing
assets (stage 3), Firefox and a `window.iep` provider for web pages such as
iep-wallet-ui (later).

## Keys and accounts — fixed, do not change

These decisions define which addresses a recovery phrase opens. Changing any of
them changes every derived account.

| | |
|---|---|
| Recovery phrase | BIP39, English word list, 12 words created (12 or 24 accepted on restore), **no** BIP39 passphrase |
| Derivation | SLIP-0010 with the ed25519 curve constant, hardened only: `m/44'/5269'/<index>'` |
| Coin type | `5269` (not registered in SLIP-0044) |
| Derived account | key seed = the 32-byte SLIP-0010 key at that path |
| Imported account | key seed = SHA256(UTF-8 passphrase), as in iep-node |
| Keys and signature | Curve25519 / KCDSA-like signature of `xin.crypto.Crypto`; account id = first 8 bytes of SHA256(public key), little-endian; address `XIN-…` (Reed-Solomon) |

Derived accounts have no passphrase: they cannot log in to the web wallet with a
passphrase and cannot forge (`startForging` sends a passphrase to the node).
Forging accounts are imported passphrase accounts.

## Security model

- The recovery phrase and imported passphrases exist in plaintext only in the
  background service worker. At rest they are in `chrome.storage.local`,
  encrypted with AES-256-GCM under a key from the password (PBKDF2-SHA256,
  600 000 iterations).
- While unlocked, the decrypted vault and its AES key are in
  `chrome.storage.session` (memory only, not readable by content scripts).
- The popup gets public data only; it never receives a key. Only the
  extension's own pages may talk to the background.
- Transactions (stage 3) are created by a node but signed locally, and only
  after the extension has checked the unsigned bytes (type, recipient, amount,
  fee) against what the user confirmed.

## Development

Node 22 (`.nvmrc`).

```bash
npm install          # .npmrc sets legacy-peer-deps (npm 10 trips over vitest's optional peers)
npm test             # unit tests, incl. vectors from iep-node
npm run build        # -> dist/, load it via chrome://extensions -> "Load unpacked"
npm run package      # -> iep-wallet-extension.zip
```

`test/vectors/node-*.json` are produced by the real node code
(`test/vectors/generator/*.java`, package `xin.crypto`, compiled against
`iep-node/build/install/iep-node/lib/*`). The crypto must keep matching them byte
for byte.

## Networks

Built-in node lists in `src/shared/networks.ts`: mainnet
`apps.infinity-economics.io`, `apps2.infinity-economics.io`; testnet
`apps-test.infinity-economics.io`; devnet `localhost:9875` (iep-docker-dev).
