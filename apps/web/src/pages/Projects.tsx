import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FolderOpen, Plus, Trash2, Film, Tv, ChevronLeft, Calendar } from 'lucide-react';
import type { Project, CreateProjectRequest } from '@zula/contracts';

const TYPE_LABEL: Record<string, string> = { music_video: 'קליפ מוזיקלי', series: 'סדרה', short_film: 'סרט קצר', social: 'תוכן סושיאל' };

const STATUS_BADGE: Record<string, string> = {
  development: 'badge-blue',
  pre_production: 'badge-gold',
  production: 'badge-green',
  post_production: 'badge-violet',
  completed: 'badge-muted',
};

const STATUS_LABEL: Record<string, string> = {
  development: 'פיתוח',
  pre_production: 'פרה-פרודקשן',
  production: 'הפקה',
  post_production: 'פוסט',
  completed: 'הושלם',
};

export function Projects() {
  const [searchParams] = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<Partial<CreateProjectRequest>>({
    title: '', language: 'he',
  });

  async function load() {
    setLoading(true);
    const r = await fetch('/api/v1/projects');
    if (r.ok) setProjects(await r.json() as Project[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const intent = searchParams.get('intent');
    const createType = searchParams.get('create');
    if (intent || createType) {
      setShowForm(true);
      if (intent) setForm(f => ({ ...f, title: intent.slice(0, 60), logline: intent }));
      if (createType) setForm(f => ({ ...f, title: TYPE_LABEL[createType] ?? createType }));
    }
  }, [searchParams]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title?.trim()) return;
    setCreating(true);
    const r = await fetch('/api/v1/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (r.ok) { setForm({ title: '', language: 'he' }); setShowForm(false); await load(); }
    setCreating(false);
  }

  async function remove(id: string) {
    if (!confirm('למחוק פרויקט זה?')) return;
    await fetch(`/api/v1/projects/${id}`, { method: 'DELETE' });
    await load();
  }

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-header-left">
          <span className="eyebrow"><FolderOpen size={12} /> ספריית פרויקטים</span>
          <h1 className="page-title">פרויקטים</h1>
          <p className="page-desc">ניהול כל הפרויקטים הקולנועיים שלך</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(v => !v)}>
          <Plus size={15} />
          פרויקט חדש
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="card card-gold" style={{ marginBottom: '1.5rem' }}>
          <div style={{ marginBottom: '1rem' }}>
            <span className="section-title"><Plus size={14} />פרויקט חדש</span>
          </div>
          <form onSubmit={create}>
            <div className="grid-3" style={{ gap: '0.75rem', marginBottom: '1rem' }}>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">שם הפרויקט *</label>
                <input
                  className="form-input"
                  value={form.title ?? ''}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="למשל: סרט הקיץ 2026"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">שפה</label>
                <select
                  className="form-select"
                  value={form.language ?? 'he'}
                  onChange={e => setForm(f => ({ ...f, language: e.target.value }))}
                >
                  <option value="he">עברית</option>
                  <option value="en">English</option>
                  <option value="ar">عربي</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">ז'אנר</label>
                <input
                  className="form-input"
                  value={form.genre ?? ''}
                  onChange={e => setForm(f => ({ ...f, genre: e.target.value }))}
                  placeholder="דרמה, קומדיה..."
                />
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">תיאור</label>
                <textarea
                  className="form-textarea"
                  value={form.logline ?? ''}
                  onChange={e => setForm(f => ({ ...f, logline: e.target.value }))}
                  placeholder="תיאור קצר של הפרויקט..."
                  rows={2}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>ביטול</button>
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Plus size={14} />}
                צור פרויקט
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Projects grid */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <span className="spinner" style={{ width: 32, height: 32 }} />
        </div>
      ) : projects.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-icon"><FolderOpen size={26} /></div>
            <div className="empty-title">אין פרויקטים עדיין</div>
            <div className="empty-desc">צור את הפרויקט הקולנועי הראשון שלך</div>
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>
              <Plus size={14} /> פרויקט חדש
            </button>
          </div>
        </div>
      ) : (
        <div className="grid-auto">
          {projects.map(p => (
            <div key={p.id} className="card card-interactive" style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {/* Status */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--gold)' }}>
                  <Film size={16} />
                  <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                    {p.language ?? 'he'}
                  </span>
                </div>
                <span className={`badge ${STATUS_BADGE[p.status] ?? 'badge-muted'}`}>
                  {STATUS_LABEL[p.status] ?? p.status}
                </span>
              </div>

              <div>
                <Link to={`/projects/${p.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700, color: 'var(--text)', marginBottom: '0.3rem', letterSpacing: '-0.01em' }}>
                    {p.title}
                  </div>
                </Link>
                {p.logline && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {p.logline}
                  </div>
                )}
              </div>

              {p.genre && (
                <span className="badge badge-muted" style={{ alignSelf: 'flex-start' }}>{p.genre}</span>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: 11, color: 'var(--text-muted)' }}>
                  <Calendar size={11} />
                  {new Date(p.created_at).toLocaleDateString('he-IL')}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    className="btn-icon"
                    onClick={() => remove(p.id)}
                    title="מחק פרויקט"
                    style={{ color: 'var(--red)', borderColor: 'rgba(239,68,68,0.15)' }}
                  >
                    <Trash2 size={13} />
                  </button>
                  <Link to={`/projects/${p.id}`} className="btn btn-secondary btn-sm">
                    <ChevronLeft size={13} />
                    פתח
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
