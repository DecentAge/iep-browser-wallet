import { useState } from 'preact/hooks';
import { call } from '../api';

function ImportPassphrase({ onDone }: { onDone: () => void }) {
  const [understood, setUnderstood] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  if (!understood)
    return (
      <div>
        <p class="warning">
          Recommended instead: use a new account of this wallet and send your funds there from your old account. A
          new account is protected by your recovery phrase; an imported passphrase is not, and you keep relying on a
          secret that may have been typed or stored elsewhere before.
        </p>
        <button onClick={() => setUnderstood(true)}>I understand, import anyway</button>
      </div>
    );
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      setError(undefined);
      try {
        await call({ type: 'importPassphrase', passphrase, name: name || undefined });
        setPassphrase('');
        onDone();
      } catch (err) {
        setError((err as Error).message);
      }
    }}>
      <input type="password" placeholder="Existing passphrase" value={passphrase} autoComplete="off" onInput={(e) => setPassphrase(e.currentTarget.value)} />
      <input placeholder="Account name (optional)" value={name} onInput={(e) => setName(e.currentTarget.value)} />
      {error && <p class="error">{error}</p>}
      <button class="primary" disabled={!passphrase}>Import</button>
    </form>
  );
}

function RevealPhrase() {
  const [password, setPassword] = useState('');
  const [phrase, setPhrase] = useState<string>();
  const [error, setError] = useState<string>();
  if (phrase)
    return (
      <div>
        <p class="warning">Never share these words.</p>
        <ol class="words">{phrase.split(' ').map((w, i) => <li key={i}>{w}</li>)}</ol>
        <button onClick={() => setPhrase(undefined)}>Hide</button>
      </div>
    );
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      try {
        setPhrase(await call<string>({ type: 'revealMnemonic', password }));
        setPassword('');
      } catch (err) {
        setError((err as Error).message);
      }
    }}>
      <input type="password" placeholder="Password" value={password} onInput={(e) => setPassword(e.currentTarget.value)} />
      {error && <p class="error">{error}</p>}
      <button disabled={!password}>Show recovery phrase</button>
    </form>
  );
}

function ResetWallet() {
  const [text, setText] = useState('');
  return (
    <div>
      <p class="warning">Removes the wallet from this browser. Only your recovery phrase (and the passphrases of imported accounts) can bring it back.</p>
      <input placeholder='Type "remove" to confirm' value={text} onInput={(e) => setText(e.currentTarget.value)} />
      <button class="danger" disabled={text !== 'remove'} onClick={async () => { await call({ type: 'resetWallet' }); location.reload(); }}>Remove wallet</button>
    </div>
  );
}

export function Advanced({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState<string>();
  const section = (id: string, title: string, body: preact.ComponentChildren) => (
    <section class="card">
      <button class="link" onClick={() => setOpen(open === id ? undefined : id)}>{title}</button>
      {open === id && body}
    </section>
  );
  return (
    <div class="screen">
      <button class="link" onClick={onBack}>← Back</button>
      <h2>Advanced</h2>
      {section('import', 'Import an existing passphrase', <ImportPassphrase onDone={onBack} />)}
      {section('reveal', 'Show recovery phrase', <RevealPhrase />)}
      {section('reset', 'Remove wallet from this browser', <ResetWallet />)}
    </div>
  );
}
