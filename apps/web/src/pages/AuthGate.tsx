import { useEffect, useState, type FormEvent, type ReactNode, type CSSProperties } from 'react';
import { apiFetch } from '../lib/api.js';

interface AuthUser {
  id: string;
  email: string;
  display_name: string;
}

type Mode = 'checking' | 'login' | 'bootstrap' | 'ready';

const panel: CSSProperties = {
  width: 'min(460px, calc(100vw - 32px))',
  margin: '10vh auto',
  padding: '32px',
  border: '1px solid #293244',
  borderRadius: 18,
  background: 'linear-gradient(145deg, #141a26, #0b1019)',
  color: '#e5e7eb',
  boxShadow: '0 24px 80px rgba(0,0,0,.35)',
  direction: 'rtl',
};

const field: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '12px 14px',
  borderRadius: 9,
  border: '1px solid #344054',
  background: '#0b111b',
  color: '#f8fafc',
  fontSize: 15,
  marginTop: 6,
};

export function AuthGate({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('checking');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('הסטודיו שלי');
  const [password, setPassword] = useState('');
  const [bootstrapToken, setBootstrapToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const statusResponse = await apiFetch('/api/v1/auth/status');
        if (!statusResponse.ok) throw new Error('לא ניתן לבדוק את מצב האימות');
        const status = await statusResponse.json() as { owner_initialized: boolean };
        if (!status.owner_initialized) {
          if (active) setMode('bootstrap');
          return;
        }
        const me = await apiFetch('/api/v1/auth/me');
        if (me.ok) {
          const body = await me.json() as { user: AuthUser };
          if (active) {
            setUser(body.user);
            setMode('ready');
          }
        } else if (active) {
          setMode('login');
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'שגיאת חיבור');
          setMode('login');
        }
      }
    }
    void check();
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const isBootstrap = mode === 'bootstrap';
      const response = await apiFetch(isBootstrap ? '/api/v1/auth/bootstrap' : '/api/v1/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(isBootstrap ? { 'x-bootstrap-token': bootstrapToken } : {}),
        },
        body: JSON.stringify(isBootstrap
          ? { email, display_name: displayName, password, workspace_name: workspaceName }
          : { email, password }),
      });
      const body = await response.json().catch(() => ({})) as { user?: AuthUser; error?: string };
      if (!response.ok) throw new Error(body.error ?? 'לא ניתן להתחבר');
      if (body.user) setUser(body.user);
      setMode('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'הפעולה נכשלה');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    try {
      await apiFetch('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setPassword('');
      setMode('login');
      setBusy(false);
    }
  }

  if (mode === 'checking') {
    return <div style={panel}><p>בודק את סביבת העבודה של ZOULA...</p></div>;
  }

  if (mode === 'ready') {
    return (
      <>
        <div style={{ direction: 'rtl', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 14, padding: '10px 24px', color: '#9aa8bd', fontSize: 13 }}>
          <span>{user?.display_name ?? 'מחובר'}</span>
          <button type="button" onClick={() => void logout()} disabled={busy} style={{ background: 'transparent', border: '1px solid #344054', color: '#cbd5e1', borderRadius: 8, padding: '6px 12px', cursor: 'pointer' }}>התנתקות</button>
        </div>
        {children}
      </>
    );
  }

  const isBootstrap = mode === 'bootstrap';
  return (
    <main style={panel}>
      <div style={{ color: '#d9a441', letterSpacing: '0.18em', fontWeight: 800, fontSize: 12 }}>ZOULA / PRIVATE WORKSPACE</div>
      <h1 style={{ fontSize: 27, margin: '12px 0 8px', color: '#f8fafc' }}>{isBootstrap ? 'הקמת סביבת עבודה' : 'ברוך הבא ל-ZOULA'}</h1>
      <p style={{ color: '#9aa8bd', lineHeight: 1.7, marginBottom: 24 }}>
        {isBootstrap ? 'צור את חשבון הבעלים הראשון ואת סביבת העבודה הפרטית שלך.' : 'התחבר כדי להמשיך להפקות ולפרויקטים שלך.'}
      </p>
      <form onSubmit={(event) => void submit(event)} style={{ display: 'grid', gap: 14 }}>
        {isBootstrap && (
          <>
            <label>שם מלא<input required minLength={2} value={displayName} onChange={e => setDisplayName(e.target.value)} style={field} /></label>
            <label>שם סביבת העבודה<input required minLength={2} value={workspaceName} onChange={e => setWorkspaceName(e.target.value)} style={field} /></label>
            <label>קוד הקמה חד-פעמי<input required value={bootstrapToken} onChange={e => setBootstrapToken(e.target.value)} style={field} /></label>
          </>
        )}
        <label>דוא״ל<input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} style={field} /></label>
        <label>סיסמה<input required type="password" minLength={isBootstrap ? 12 : 1} autoComplete={isBootstrap ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} style={field} /></label>
        {error && <p role="alert" style={{ color: '#fca5a5', margin: 0 }}>{error}</p>}
        <button type="submit" disabled={busy} style={{ border: 0, borderRadius: 9, padding: 13, background: '#d09a3a', color: '#10141d', fontWeight: 800, cursor: busy ? 'wait' : 'pointer', marginTop: 8 }}>
          {busy ? 'מבצע...' : isBootstrap ? 'צור סביבת עבודה' : 'התחברות'}
        </button>
      </form>
    </main>
  );
}
