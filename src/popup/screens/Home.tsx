import { useState } from 'preact/hooks';
import type { WalletState } from '../../shared/messages';
import { NETWORKS, type NetworkId } from '../../shared/networks';
import { call } from '../api';
import { Advanced } from './Advanced';

export function Home({ state, refresh }: { state: WalletState; refresh: () => void }) {
  const [view, setView] = useState<'main' | 'advanced'>('main');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>();
  const current = state.accounts.find((a) => a.id === state.selected)!;

  const run = async (f: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await f();
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (view === 'advanced') return <Advanced onBack={() => { setView('main'); refresh(); }} />;

  return (
    <div class="screen">
      <header class="bar">
        <select value={state.network} onChange={(e) => run(() => call({ type: 'setNetwork', network: e.currentTarget.value as NetworkId }))}>
          {Object.values(NETWORKS).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
        </select>
        <button class="small" onClick={() => run(() => call({ type: 'lock' }))}>Lock</button>
      </header>

      <section class="card">
        <div class="row">
          <strong>{current.name}</strong>
          {current.kind === 'imported' && <span class="badge" title="Imported from a passphrase, not covered by the recovery phrase">imported</span>}
        </div>
        <button class="address" title="Copy address" onClick={async () => { await navigator.clipboard.writeText(current.rs); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>
          {current.rs} <span class="muted small">{copied ? 'copied' : 'copy'}</span>
        </button>
      </section>

      <h3>Accounts</h3>
      <ul class="accounts">
        {state.accounts.map((a) => (
          <li key={a.id} class={a.id === current.id ? 'active' : ''} onClick={() => run(() => call({ type: 'selectAccount', id: a.id }))}>
            <span>{a.name}{a.kind === 'imported' && <span class="badge">imported</span>}</span>
            <span class="muted small">{a.rs.slice(0, 9)}…{a.rs.slice(-5)}</span>
          </li>
        ))}
      </ul>
      {error && <p class="error">{error}</p>}
      <button onClick={() => run(() => call({ type: 'addAccount' }))}>+ Add account</button>
      <button class="link" onClick={() => setView('advanced')}>Advanced</button>
    </div>
  );
}
