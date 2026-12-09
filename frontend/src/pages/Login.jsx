import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { DEMO, EDITOR_READY, isLoggedIn, login } from '../lib/api';

export const Login = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  if (isLoggedIn()) return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(username, password);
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
        <p className="eyebrow">Admin</p>
        <h1>Welcome back.</h1>
        <p className="login__hint">
          {DEMO ? 'Preview mode: any username and password will open the editor. Changes stay in this browser.' : EDITOR_READY ? 'Sign in to edit the portfolio.' : 'The editor is not connected to its server yet, so signing in is switched off.'}
        </p>
        <label htmlFor="user">Username</label>
        <input id="user" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
        <label htmlFor="pw">Password</label>
        <div className="login__pw">
          <input id="pw" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button>
        </div>
        {error && <p className="login__error" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
};
