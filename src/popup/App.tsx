import { useEffect, useState } from 'preact/hooks';
import type { WalletState } from '../shared/messages';
import { call } from './api';
import { Onboarding } from './screens/Onboarding';
import { Unlock } from './screens/Unlock';
import { Home } from './screens/Home';

export function App() {
  const [state, setState] = useState<WalletState>();
  const [error, setError] = useState<string>();
  const refresh = () => call<WalletState>({ type: 'getState' }).then(setState, (e) => setError(e.message));
  useEffect(() => void refresh(), []);

  if (error) return <div class="screen"><p class="error">{error}</p></div>;
  if (!state) return <div class="screen"><p class="muted">Loading…</p></div>;
  if (!state.initialized) return <Onboarding onDone={refresh} />;
  if (!state.unlocked) return <Unlock onDone={refresh} />;
  return <Home state={state} refresh={refresh} />;
}
