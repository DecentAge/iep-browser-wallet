import { useState } from 'preact/hooks';
import { call } from '../api';

export function Unlock({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async (e: Event) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await call({ type: 'unlock', password });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form class="screen center" onSubmit={submit}>
      <h1>IEP Wallet</h1>
      <p class="muted">Enter your password to unlock.</p>
      <input type="password" placeholder="Password" value={password} autoFocus onInput={(e) => setPassword(e.currentTarget.value)} />
      {error && <p class="error">{error}</p>}
      <button class="primary" disabled={busy || !password}>{busy ? 'Unlocking…' : 'Unlock'}</button>
    </form>
  );
}
