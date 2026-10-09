import { useMemo, useState } from 'preact/hooks';
import { call } from '../api';

type Step = 'welcome' | 'password' | 'show' | 'confirm' | 'restore';
const MIN = 8;

function PasswordFields({ onChange }: { onChange: (p: string | undefined) => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const update = (x: string, y: string) => onChange(x.length >= MIN && x === y ? x : undefined);
  return (
    <>
      <input type="password" placeholder={`New password (min. ${MIN} characters)`} value={a} onInput={(e) => { setA(e.currentTarget.value); update(e.currentTarget.value, b); }} />
      <input type="password" placeholder="Repeat password" value={b} onInput={(e) => { setB(e.currentTarget.value); update(a, e.currentTarget.value); }} />
      {b && a !== b && <p class="error">The passwords differ.</p>}
      <p class="muted small">The password unlocks the wallet on this device only. It cannot recover the wallet — the recovery phrase can.</p>
    </>
  );
}

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>('welcome');
  const [password, setPassword] = useState<string>();
  const [mnemonic, setMnemonic] = useState('');
  const [restoreWords, setRestoreWords] = useState('');
  const [saved, setSaved] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const words = mnemonic.split(' ');
  const asked = useMemo(() => {
    const idx = new Set<number>();
    while (mnemonic && idx.size < 3) idx.add(crypto.getRandomValues(new Uint32Array(1))[0] % words.length);
    return [...idx].sort((x, y) => x - y);
  }, [mnemonic]);

  const create = async (phrase: string) => {
    setBusy(true);
    setError(undefined);
    try {
      await call({ type: 'createWallet', mnemonic: phrase, password: password! });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (step === 'welcome')
    return (
      <div class="screen center">
        <h1>IEP Wallet</h1>
        <p class="muted">Your wallet for Infinity Economics (XIN).</p>
        <button class="primary" onClick={() => setStep('password')}>Create a new wallet</button>
        <button onClick={() => setStep('restore')}>Restore from recovery phrase</button>
      </div>
    );

  if (step === 'password')
    return (
      <div class="screen">
        <h2>Create a password</h2>
        <PasswordFields onChange={setPassword} />
        <button class="primary" disabled={!password} onClick={async () => { setMnemonic(await call<string>({ type: 'generateMnemonic' })); setStep('show'); }}>Continue</button>
        <button class="link" onClick={() => setStep('welcome')}>Back</button>
      </div>
    );

  if (step === 'show')
    return (
      <div class="screen">
        <h2>Your recovery phrase</h2>
        <p class="warning">Write these 12 words down on paper, in this order, and keep them safe. Anyone who has them owns your funds. Nobody — including IEP support — will ever ask for them.</p>
        <ol class="words">{words.map((w, i) => <li key={i}>{w}</li>)}</ol>
        <label class="check"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.currentTarget.checked)} /> I have written down my recovery phrase.</label>
        <button class="primary" disabled={!saved} onClick={() => setStep('confirm')}>Continue</button>
      </div>
    );

  if (step === 'confirm') {
    const correct = asked.every((i) => (answers[i] ?? '').trim().toLowerCase() === words[i]);
    return (
      <div class="screen">
        <h2>Confirm your recovery phrase</h2>
        {asked.map((i) => (
          <input key={i} placeholder={`Word #${i + 1}`} value={answers[i] ?? ''} onInput={(e) => setAnswers({ ...answers, [i]: e.currentTarget.value })} />
        ))}
        {error && <p class="error">{error}</p>}
        <button class="primary" disabled={!correct || busy} onClick={() => create(mnemonic)}>{busy ? 'Creating…' : 'Create wallet'}</button>
        <button class="link" onClick={() => setStep('show')}>Show the words again</button>
      </div>
    );
  }

  return (
    <div class="screen">
      <h2>Restore a wallet</h2>
      <textarea rows={3} placeholder="Recovery phrase (12 or 24 words)" value={restoreWords} onInput={(e) => setRestoreWords(e.currentTarget.value)} />
      <PasswordFields onChange={setPassword} />
      {error && <p class="error">{error}</p>}
      <button class="primary" disabled={!password || !restoreWords.trim() || busy} onClick={() => create(restoreWords)}>{busy ? 'Restoring…' : 'Restore'}</button>
      <button class="link" onClick={() => setStep('welcome')}>Back</button>
    </div>
  );
}
