import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Music, Tv, Film, Smartphone, ArrowLeft, Zap, Cpu,
  FolderOpen, Layers, Sparkles, TrendingUp,
} from 'lucide-react';

const QUICK_ACTIONS = [
  { id: 'music_video', label: 'קליפ לשיר',     desc: 'בחר שיר וצור קליפ מקצועי',       icon: Music,       variant: 'purple', hint: 'TikTok · Instagram · YouTube' },
  { id: 'series',      label: 'סדרה',           desc: 'סדרת פרקים עם דמויות קבועות',     icon: Tv,          variant: 'pink',   hint: 'עד 12 פרקים' },
  { id: 'short_film',  label: 'סרט קצר',        desc: 'סרטון נרטיבי עם תסריט מלא',       icon: Film,        variant: 'cyan',   hint: '3–15 דקות' },
  { id: 'social',      label: 'תוכן סושיאל',    desc: 'ריל, טיקטוק, סטוריז',              icon: Smartphone,  variant: 'gold',   hint: 'אנכי 9:16' },
];

const STATUS_BADGE: Record<string, string> = {
  development: 'badge-purple', pre_production: 'badge-cyan',
  production: 'badge-pink', post_production: 'badge-gold', completed: 'badge-green',
};
const STATUS_LABEL: Record<string, string> = {
  development: 'פיתוח', pre_production: 'פרה-פרודקשן',
  production: 'הפקה', post_production: 'פוסט', completed: 'הושלם',
};

interface Stats { api: boolean; engines: number; projects: number; jobs: number; }

export function Dashboard() {
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const [stats, setStats] = useState<Stats>({ api: false, engines: 0, projects: 0, jobs: 0 });
  const [recentProjects, setRecentProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.allSettled([
      fetch('/health').then(r => r.json()),
      fetch('/api/v1/projects').then(r => r.json()),
      fetch('/api/v1/jobs').then(r => r.json()),
    ]).then(([health, projects, jobs]) => {
      const h = health.status === 'fulfilled' ? health.value : null;
      const p = projects.status === 'fulfilled' ? projects.value : { items: [], total: 0 };
      const j = jobs.status === 'fulfilled' ? jobs.value : { total: 0 };
      setStats({
        api: h?.status === 'ok' || h?.status === 'degraded',
        engines: h?.engines_registered ?? 0,
        projects: p.total ?? (p.items?.length ?? 0),
        jobs: j.total ?? 0,
      });
      setRecentProjects((p.items ?? []).slice(0, 4));
      setLoading(false);
    });
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    navigate(`/projects?intent=${encodeURIComponent(prompt.trim())}`);
  };

  const handleQuick = (id: string) => navigate(`/projects?create=${id}`);

  return (
    <div className="page">
      {/* ── Hero ── */}
      <div className="dash-hero">
        <div className="dash-hero-eyebrow">
          <Sparkles size={12} />
          ZOULA Creative Studio
        </div>
        <h1 className="dash-hero-title">מה תרצה ליצור היום?</h1>
        <p className="dash-hero-sub">תאר את הפרויקט שלך — ZOULA יטפל בשאר</p>
        <form className="dash-hero-form" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            className="dash-hero-input"
            placeholder="קליפ לשיר רומנטי בעברית, 90 שניות, לאינסטגרם..."
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
          />
          <button className="btn btn-primary dash-hero-btn" type="submit" disabled={!prompt.trim()}>
            <ArrowLeft size={16} />
            <span>צור</span>
          </button>
        </form>
      </div>

      {/* ── Quick Actions ── */}
      <div className="dash-actions">
        {QUICK_ACTIONS.map(a => {
          const Icon = a.icon;
          return (
            <div
              key={a.id}
              className={`action-card ${a.variant}`}
              onClick={() => handleQuick(a.id)}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && handleQuick(a.id)}
              title={`לחץ כדי ליצור ${a.label}`}
            >
              <div className="action-card-icon"><Icon size={22} /></div>
              <div className="action-card-title">{a.label}</div>
              <div className="action-card-desc">{a.desc}</div>
              <div style={{ marginTop: '0.5rem', fontSize: '11px', opacity: 0.4 }}>{a.hint}</div>
              <div className="action-card-arrow"><ArrowLeft size={14} /></div>
            </div>
          );
        })}
      </div>

      {/* ── Status Bar ── */}
      <div className="dash-status-bar">
        <div className={`dash-status-item ${stats.api ? 'ok' : 'err'}`}>
          <Zap size={13} /><span>API {stats.api ? 'פעיל' : 'מנותק'}</span>
        </div>
        <div className="dash-status-item"><Cpu size={13} /><span>{stats.engines} מנועים</span></div>
        <div className="dash-status-item"><FolderOpen size={13} /><span>{stats.projects} פרויקטים</span></div>
        <div className="dash-status-item"><Layers size={13} /><span>{stats.jobs} משימות</span></div>
      </div>

      {/* ── Recent Projects ── */}
      {!loading && recentProjects.length > 0 && (
        <div style={{ marginTop: '2rem' }}>
          <div className="section-header">
            <span className="section-title"><TrendingUp size={15} />פרויקטים אחרונים</span>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/projects')}>כל הפרויקטים ←</button>
          </div>
          <div className="grid-auto">
            {recentProjects.map((p: any) => (
              <div key={p.id} className="card card-interactive" onClick={() => navigate(`/projects/${p.id}`)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '0.3rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.title || p.name}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                      {(p.logline || p.description || '').slice(0, 90)}
                      {(p.logline || p.description || '').length > 90 ? '...' : ''}
                    </div>
                  </div>
                  <span className={`badge ${STATUS_BADGE[p.status] ?? 'badge-muted'}`}>
                    {STATUS_LABEL[p.status] ?? p.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Empty state ── */}
      {!loading && recentProjects.length === 0 && (
        <div className="empty-state" style={{ marginTop: '2rem', paddingTop: '2rem' }}>
          <div className="empty-icon"><Film size={28} /></div>
          <div className="empty-title">מוכן ליצור</div>
          <div className="empty-desc">בחר אחד מהפורמטים למעלה או הקלד תיאור חופשי — ZOULA יתכנן את ההפקה</div>
        </div>
      )}
    </div>
  );
}
