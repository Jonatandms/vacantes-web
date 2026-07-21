import { useEffect, useState } from 'react';
import { AppLayout } from './components/layout/AppLayout';
import { LoginGate } from './components/auth/LoginGate';
import { initAuth } from './lib/auth/cognitoAuth';

type AuthState = 'loading' | 'authenticated' | 'unauthenticated';

function App() {
  const [authState, setAuthState] = useState<AuthState>('loading');

  useEffect(() => {
    initAuth().then((authenticated) => setAuthState(authenticated ? 'authenticated' : 'unauthenticated'));
  }, []);

  if (authState === 'loading') return null;
  if (authState === 'unauthenticated') return <LoginGate />;
  return <AppLayout />;
}

export default App;
