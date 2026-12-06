import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { DEMO, isLoggedIn, login } from '../lib/api';

export const Login = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (isLoggedIn()) return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login">
      <form className="login__card" onSubmit={submit}>
        <p className="eyebrow">Editor</p>
        <h1>Welcome back.</h1>
        <p className="login__hint">
          {DEMO ? 'Demo mode — sign in with the password "demo". Changes stay in this browser.' : 'Sign in to add photos and videos to the site.'}
        </p>
        <label htmlFor="pw">Password</label>
        <input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
        {error && <p className="login__error" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
};
