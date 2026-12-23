import React, { useEffect, useState } from 'react';
import { Cpu, RefreshCw, Image, Video, Mic, Film, CheckCircle, Zap, ExternalLink, AlertTriangle } from 'lucide-react';

type Engine = { engine_id: string; display_name: string; base_url: string; status?: string; latency_ms?: number; version?: string };
type WorkflowSummary = { id: string; title: string; task: string; output: string; engine: string };

const ENGINE_ICONS: Record<string, React.ReactNode> = {
  image:   <Image size={18} />, video: <Video size={18} />,
  voice:   <Mic size={18} />,   story: <Film size={18} />,
  lipsync: <Mic size={18} />,   quality: <CheckCircle size={18} />,
  comfyui: <Zap size={18} />,
};

const ENGINE_DESC: Record<string, string> = {
  image:   'יצירת תמונות AI — SD 1.5 / SDXL / ComfyUI',
  video:   'יצירת וידאו — WAN 2.2 14B / 5B',
  voice:   'קריינות — ElevenLabs / Google TTS',
  story:   'כתיבת תסריטים — Gemini / GPT-4',
  lipsync: 'סנכרון שפתיים — Wav2Lip / MuseTalk',
  quality: 'בקרת איכות — ניתוח אוטומטי',
  comfyui: 'ComfyUI Backend — GPU inference',
};

const sc = (s?: string) => (!s || s === 'offline') ? 'offline' : (s === 'ok' || s === 'online') ? 'online' : 'warn';
const sb = (s?: string) => (!s || s === 'offline') ? 'badge-muted' : (s === 'ok' || s === 'online') ? 'badge-green' : 'badge-yellow';
const sl = (s?: string) => (!s || s === 'offline') ? 'Offline' : (s === 'ok' || s === 'online') ? 'Online' : 'Degraded';

export function Engines() {
  const [engines,   setEngines]   = useState<Engine[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowSummary[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [last,      setLast]      = useState('');

  async function fetchAll() {
    setLoading(true);
    const [e, w] = await Promise.allSettled([
      fetch('/api/v1/engines/status').then(r => r.json()),
      fetch('/api/v1/workflows').then(r => r.json()),
    ]);
    if (e.status === 'fulfilled') setEngines(((e.value as { engines?: Engine[] }).engines) ?? []);
    if (w.status === 'fulfilled') setWorkflows(((w.value as { workflows?: WorkflowSummary[] }).workflows) ?? []);
    setLast(new Date().toLocaleTimeString('he-IL'));
    setLoading(false);
  }

  useEffect(() => { fetchAll(); }, []);

  const online  = engines.filter(e => sc(e.status) === 'online').length;
  const offline = engines.filter(e => sc(e.status) === 'offline').length;
  const warn    = engines.filter(e => sc(e.status) === 'warn').length;

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-header-left">
          <span className="eyebrow"><Cpu size={12} /> מנועי הפקה</span>
          <h1 className="page-title">מנועים</h1>
          {last && <p className="page-desc">עדכון אחרון: {last}</p>}
        </div>
        <button className="btn btn-secondary" onClick={fetchAll} disabled={loading}>
          <RefreshCw size={14} style={loading ? { animation: 'spin 0.7s linear infinite' } : {}} />
          בדוק חיבורים
        </button>
      </div>

      {/* Summary row */}
      <div className="stat-grid" style={{ marginBottom: '2rem' }}>
        <div className="stat-tile green">
          <div className="stat-label"><CheckCircle size={12} />Online</div>
          <div className="stat-value green">{online}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label"><AlertTriangle size={12} />Degraded</div>
          <div className="stat-value">{warn}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label"><Cpu size={12} />Offline</div>
          <div className="stat-value" style={{ color: 'var(--text-muted)' }}>{offline}</div>
        </div>
        <div className="stat-tile violet">
          <div className="stat-label"><Zap size={12} />Workflows</div>
          <div className="stat-value violet">{workflows.length}</div>
        </div>
      </div>

      <div className="grid-2" style={{ gap: '1.5rem' }}>
        {/* Engines list */}
        <div>
          <div className="section-header">
            <span className="section-title"><Cpu size={15} />כל המנועים</span>
          </div>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center' }}>
              <span className="spinner" style={{ width: 28, height: 28 }} />
            </div>
          ) : engines.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <div className="empty-icon"><Cpu size={24} /></div>
                <div className="empty-title">אין מנועים רשומים</div>
                <div className="empty-desc">NEXUS לא שלח engines — בדוק שה-API רץ</div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {engines.map(eng => (
                <div key={eng.engine_id} className={`engine-card ${sc(eng.status)}`} style={{ gap: '0.9rem' }}>
                  <div className="engine-icon" style={sc(eng.status) === 'online' ? { color: 'var(--green)', background: 'var(--green-dim)' } : {}}>
                    {ENGINE_ICONS[eng.engine_id] ?? <Cpu size={18} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="engine-name">{eng.display_name}</div>
                    <div className="engine-desc">{ENGINE_DESC[eng.engine_id] ?? eng.base_url}</div>
                  </div>
                  {eng.latency_ms != null && (
                    <span className="engine-latency">{eng.latency_ms}ms</span>
                  )}
                  <span className={`badge ${sb(eng.status)}`}>{sl(eng.status)}</span>
                  <a href={eng.base_url + '/docs'} target="_blank" rel="noreferrer" className="btn-icon" title="פתח Docs">
                    <ExternalLink size={12} />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Workflows per engine */}
        <div>
          <div className="section-header">
            <span className="section-title"><Zap size={15} />ComfyUI Workflows</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Workflow</th><th>משימה</th><th>מנוע</th><th>פלט</th></tr>
              </thead>
              <tbody>
                {workflows.length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>אין workflows</td></tr>
                ) : workflows.map(wf => (
                  <tr key={wf.id}>
                    <td style={{ color: 'var(--text)', fontWeight: 500 }}>{wf.title}</td>
                    <td><code>{wf.task.replace(/_/g, ' ')}</code></td>
                    <td><span className="badge badge-muted">{wf.engine}</span></td>
                    <td>
                      <span className={`badge ${wf.output === 'image' ? 'badge-violet' : wf.output === 'video' ? 'badge-cyan' : 'badge-green'}`}>
                        {wf.output}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
