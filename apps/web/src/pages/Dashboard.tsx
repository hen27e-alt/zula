import React, { useEffect, useState } from 'react';
import {
  Activity, Cpu, FolderOpen, Layers, Zap,
  RefreshCw, TrendingUp, Film, Mic, Image, Video,
  CheckCircle, Clock, XCircle, Circle,
} from 'lucide-react';

type ApiHealth    = { status: string; version?: string };
type EngineInfo   = { engine_id: string; display_name: string; base_url: string; status?: string; latency_ms?: number };
type JobsRes      = { total: number; items: Array<{ status: string }> };
type WorkflowsRes = { workflows: Array<{ id: string; title: string; task: string; output: string }> };

const ENGINE_ICONS: Record<string, React.ReactNode> = {
  image: <Image size={16} />, video: <Video size={16} />, voice: <Mic size={16} />,
  story: <Film size={16} />, lipsync: <Mic size={16} />, quality: <CheckCircle size={16} />,
};
const OUTPUT_BADGE: Record<string, string> = { image: 'badge-violet', video: 'badge-cyan', audio: 'badge-green' };

const sc = (s?: string) => (!s || s === 'offline') ? 'offline' : (s === 'ok' || s === 'online') ? 'online' : 'warn';
const sb = (s?: string) => (!s || s === 'offline') ? 'badge-muted' : (s === 'ok' || s === 'online') ? 'badge-green' : 'badge-yellow';
const sl = (s?: string) => (!s || s === 'offline') ? 'offline' : (s === 'ok' || s === 'online') ? 'online' : 'degraded';

export function Dashboard() {
  const [health,    setHealth]   = useState<ApiHealth | null>(null);
  const [engines,   setEngines]  = useState<EngineInfo[]>([]);
  const [jobs,      setJobs]     = useState<JobsRes>({ total: 0, items: [] });
  const [projects,  setProjCount]= useState(0);
  const [workflows, setWf]       = useState<WorkflowsRes>({ workflows: [] });
  const [loading,   setLoading]  = useState(true);
  const [lastUpdated, setLast]   = useState('');

  async function fetchAll() {
    setLoading(true);
    const [h, e, j, p, w] = await Promise.allSettled([
      fetch('/health').then(r => r.json()),
      fetch('/api/v1/engines/status').then(r => r.json()),
      fetch('/api/v1/jobs').then(r => r.json()),
      fetch('/api/v1/projects').then(r => r.json()),
      fetch('/api/v1/workflows').then(r => r.json()),
    ]);
    if (h.status === 'fulfilled') setHealth(h.value as ApiHealth);
    if (e.status === 'fulfilled') setEngines(((e.value as { engines?: EngineInfo[] }).engines) ?? []);
    if (j.status === 'fulfilled') setJobs(j.value as JobsRes);
    if (p.status === 'fulfilled') setProjCount(Array.isArray(p.value) ? (p.value as unknown[]).length : 0);
    if (w.status === 'fulfilled') setWf(w.value as WorkflowsRes);
    setLast(new Date().toLocaleTimeString('he-IL'));
    setLoading(false);
  }

  useEffect(() => { fetchAll(); }, []);

  const apiOnline     = health?.status === 'ok' || health?.status === 'degraded';
  const enginesOnline = engines.filter(e => e.status === 'ok' || e.status === 'online').length;
  const jobDone       = jobs.items.filter(j => j.status === 'done').length;
  const jobRunning    = jobs.items.filter(j => j.status === 'running').length;
  const jobFailed     = jobs.items.filter(j => j.status === 'failed').length;
  const jobPending    = jobs.items.filter(j => j.status === 'pending').length;

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-header-left">
          <span className="eyebrow"><Activity size={12} /> סטטוס מערכת</span>
          <h1 className="page-title">לוח בקרה</h1>
          {lastUpdated && <p className="page-desc">עדכון אחרון: {lastUpdated}</p>}
        </div>
        <button className="btn btn-secondary" onClick={fetchAll} disabled={loading}>
          <RefreshCw size={14} style={loading ? { animation: 'spin 0.7s linear infinite' } : {}} />
          רענן
        </button>
      </div>

      {/* KPIs */}
      <div className="stat-grid">
        <div className={`stat-tile ${apiOnline ? 'green' : 'gold'}`}>
          <div className="stat-label"><Zap size={12} />API</div>
          <div className={`stat-value ${apiOnline ? 'green' : ''}`}>{apiOnline ? 'ON' : 'OFF'}</div>
          <div className="stat-sub">{health?.version ?? 'zoula-api'}</div>
        </div>
        <div className="stat-tile violet">
          <div className="stat-label"><Cpu size={12} />מנועים</div>
          <div className="stat-value violet">{enginesOnline}<span style={{ fontSize: 16, color: 'var(--text-muted)' }}>/{engines.length}</span></div>
          <div className="stat-sub">פעילים</div>
        </div>
        <div className="stat-tile gold">
          <div className="stat-label"><FolderOpen size={12} />פרויקטים</div>
          <div className="stat-value gold">{projects}</div>
          <div className="stat-sub">סה"כ</div>
        </div>
        <div className="stat-tile cyan">
          <div className="stat-label"><Layers size={12} />Workflows</div>
          <div className="stat-value cyan">{workflows.workflows.length}</div>
          <div className="stat-sub">ComfyUI</div>
        </div>
        <div className="stat-tile green">
          <div className="stat-label"><TrendingUp size={12} />משימות</div>
          <div className="stat-value green">{jobs.total}</div>
          <div className="stat-sub">{jobRunning} רצות · {jobFailed} נכשלו</div>
        </div>
      </div>

      <div className="grid-2" style={{ gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Engines */}
        <div>
          <div className="section-header">
            <span className="section-title"><Cpu size={15} />מנועי AI</span>
            <span className="badge badge-muted">{engines.length}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {engines.length === 0 ? (
              <div className="card">
                <div className="empty-state" style={{ padding: '1.5rem' }}>
                  <div className="empty-icon"><Cpu size={22} /></div>
                  <div className="empty-title">אין מנועים מחוברים</div>
                  <div className="empty-desc">הפעל מנועים מדף המנועים</div>
                </div>
              </div>
            ) : engines.map(eng => (
              <div key={eng.engine_id} className={`engine-card ${sc(eng.status)}`}>
                <div className="engine-icon">{ENGINE_ICONS[eng.engine_id] ?? <Cpu size={16} />}</div>
                <div>
                  <div className="engine-name">{eng.display_name}</div>
                  <div className="engine-desc">{eng.engine_id}</div>
                </div>
                {eng.latency_ms != null && <span className="engine-latency">{eng.latency_ms}ms</span>}
                <span className={`badge ${sb(eng.status)}`}>{sl(eng.status)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Workflows */}
        <div>
          <div className="section-header">
            <span className="section-title"><Layers size={15} />ComfyUI Workflows</span>
            <span className="badge badge-muted">{workflows.workflows.length}</span>
          </div>
          {workflows.workflows.length === 0 ? (
            <div className="card">
              <div className="empty-state" style={{ padding: '1.5rem' }}>
                <div className="empty-icon"><Layers size={22} /></div>
                <div className="empty-title">אין workflows</div>
              </div>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>שם</th><th>משימה</th><th>פלט</th></tr>
                </thead>
                <tbody>
                  {workflows.workflows.map(wf => (
                    <tr key={wf.id}>
                      <td style={{ color: 'var(--text)', fontWeight: 500 }}>{wf.title}</td>
                      <td><code>{wf.task}</code></td>
                      <td><span className={`badge ${OUTPUT_BADGE[wf.output] ?? 'badge-muted'}`}>{wf.output}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Jobs bar */}
      {jobs.total > 0 && (
        <div>
          <div className="section-header">
            <span className="section-title"><Activity size={15} />משימות</span>
          </div>
          <div className="card">
            <div style={{ display: 'flex', gap: '2rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
              {[
                { label: 'הושלמו',  count: jobDone,    icon: <CheckCircle size={14} />, color: 'var(--green)' },
                { label: 'רצות',    count: jobRunning, icon: <Clock size={14} />,       color: 'var(--gold)' },
                { label: 'נכשלו',   count: jobFailed,  icon: <XCircle size={14} />,     color: 'var(--red)' },
                { label: 'ממתינות', count: jobPending, icon: <Circle size={14} />,      color: 'var(--text-muted)' },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: item.color }}>
                  {item.icon}
                  <span style={{ fontWeight: 600 }}>{item.count}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{item.label}</span>
                </div>
              ))}
            </div>
            <div className="progress-bar">
              <div className="progress-fill green" style={{ width: jobs.total ? `${(jobDone / jobs.total) * 100}%` : '0%' }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
