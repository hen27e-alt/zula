import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

interface Project {
  id: string;
  title: string;
  type: string;
  status: string;
  language: string;
  genre?: string;
  logline?: string;
  created_at: string;
}

const card: React.CSSProperties = {
  background: '#172033', border: '1px solid #29364d', borderRadius: 14, padding: '1.1rem 1.25rem',
  cursor: 'pointer', transition: 'border-color .15s',
};
const inp: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', background: '#111827', color: '#f8fafc',
  border: '1px solid #334155', borderRadius: 9, padding: '0.7rem 0.9rem', fontSize: '0.9rem',
};
const badge = (status: string): React.CSSProperties => ({
  display: 'inline-block', padding: '2px 10px', borderRadius: 20, fontSize: '0.72rem',
  fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
  background: status === 'production' ? '#16a34a33' : status === 'development' ? '#1d4ed833' : '#475569',
  color: status === 'production' ? '#86efac' : status === 'development' ? '#93c5fd' : '#94a3b8',
});

export function Projects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('series');
  const [language, setLanguage] = useState('he');
  const [genre, setGenre] = useState('');
  const [logline, setLogline] = useState('');
  const [err, setErr] = useState('');
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/projects');
      if (res.ok) setProjects(await res.json() as Project[]);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function createProject() {
    if (!title.trim()) return;
    setErr('');
    const res = await fetch('/api/v1/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title.trim(), type, language, genre: genre.trim() || undefined, logline: logline.trim() || undefined }),
    });
    if (!res.ok) { setErr('שגיאה ביצירת פרויקט'); return; }
    const p = await res.json() as Project;
    setCreating(false);
    setTitle(''); setGenre(''); setLogline('');
    navigate(`/projects/${p.id}`);
  }

  async function deleteProject(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('למחוק פרויקט זה?')) return;
    await fetch(`/api/v1/projects/${id}`, { method: 'DELETE' });
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }

  return (
    <section style={{ direction: 'rtl', color: '#e5e7eb', maxWidth: 1100, margin: '0 auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
        <div>
          <div style={{ color: '#38bdf8', fontSize: '0.78rem', letterSpacing: '0.12em', fontWeight: 700 }}>ZOULA STUDIO</div>
          <h1 style={{ margin: '0.3rem 0 0', fontSize: '1.8rem', color: '#f8fafc' }}>הפרויקטים שלי</h1>
        </div>
        <button
          onClick={() => setCreating(true)}
          style={{ background: '#2563eb', color: '#fff', border: 0, borderRadius: 10, padding: '0.7rem 1.4rem', fontWeight: 700, cursor: 'pointer', fontSize: '0.95rem' }}
        >
          + פרויקט חדש
        </button>
      </header>

      {creating && (
        <div style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 14, padding: '1.4rem', marginBottom: '1.5rem' }}>
          <h2 style={{ marginTop: 0, color: '#f8fafc' }}>פרויקט חדש</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 6, color: '#cbd5e1', fontSize: '0.85rem' }}>שם הפרויקט *</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="שם הסדרה / הסרט" style={inp} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 6, color: '#cbd5e1', fontSize: '0.85rem' }}>סוג</label>
              <select value={type} onChange={(e) => setType(e.target.value)} style={inp}>
                <option value="series">סדרה</option>
                <option value="film">סרט</option>
                <option value="short">סרט קצר</option>
                <option value="commercial">פרסומת</option>
                <option value="clip">קליפ</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 6, color: '#cbd5e1', fontSize: '0.85rem' }}>שפה</label>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} style={inp}>
                <option value="he">עברית</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 6, color: '#cbd5e1', fontSize: '0.85rem' }}>ז׳אנר</label>
              <input value={genre} onChange={(e) => setGenre(e.target.value)} placeholder="דרמה, מתח, קומדיה..." style={inp} />
            </div>
          </div>
          <label style={{ display: 'block', marginBottom: 6, color: '#cbd5e1', fontSize: '0.85rem' }}>Logline (משפט תקציר)</label>
          <textarea value={logline} onChange={(e) => setLogline(e.target.value)} rows={2} placeholder="תאר את הפרויקט במשפט אחד..." style={{ ...inp, resize: 'vertical', marginBottom: 14 }} />
          {err && <p style={{ color: '#f87171', margin: '0 0 10px' }}>{err}</p>}
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => void createProject()} disabled={!title.trim()} style={{ background: '#2563eb', color: '#fff', border: 0, borderRadius: 9, padding: '0.65rem 1.3rem', fontWeight: 700, cursor: 'pointer' }}>
              צור פרויקט
            </button>
            <button onClick={() => setCreating(false)} style={{ background: 'transparent', color: '#94a3b8', border: '1px solid #334155', borderRadius: 9, padding: '0.65rem 1rem', cursor: 'pointer' }}>
              ביטול
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p style={{ color: '#64748b' }}>טוען פרויקטים...</p>
      ) : projects.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🎬</div>
          <p>עדיין אין פרויקטים. לחץ על ״+ פרויקט חדש״ כדי להתחיל.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
          {projects.map((p) => (
            <div key={p.id} style={card} onClick={() => navigate(`/projects/${p.id}`)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: '#f1f5f9' }}>{p.title}</h3>
                <button
                  onClick={(e) => void deleteProject(p.id, e)}
                  style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '1rem', padding: '0 4px', lineHeight: 1 }}
                  title="מחק"
                >×</button>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                <span style={badge(p.status)}>{p.status}</span>
                <span style={{ ...badge(''), background: '#1e293b' }}>{p.type}</span>
                {p.genre && <span style={{ ...badge(''), background: '#1e293b' }}>{p.genre}</span>}
              </div>
              {p.logline && <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.85rem', lineHeight: 1.5 }}>{p.logline}</p>}
              <p style={{ margin: '8px 0 0', color: '#475569', fontSize: '0.75rem' }}>{new Date(p.created_at).toLocaleDateString('he-IL')}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
