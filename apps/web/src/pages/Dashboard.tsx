import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';

interface EngineStatus {
  id: string;
  online: boolean;
  status: string;
  latencyMs: number;
  version?: string;
}

interface JobStats {
  total: number;
  pending: number;
  running: number;
  done: number;
  failed: number;
}

interface WorkflowSummary {
  id: string;
  title: string;
  task: string;
  engine: string;
  output: string;
}

interface DashboardData {
  apiStatus: 'ok' | 'degraded' | 'down' | 'loading';
  engines: EngineStatus[];
  jobs: JobStats;
  workflows: WorkflowSummary[];
  projectCount: number;
}

const ENGINE_LABELS: Record<string, string> = {
  story: 'תסריט',
  image: 'תמונה',
  video: 'וידאו',
  voice: 'קול',
  lipsync: 'ליפ-סינק',
  editing: 'עריכה',
  quality: 'QC',
};

export function Dashboard() {
  const [data, setData] = useState<DashboardData>({
    apiStatus: 'loading',
    engines: [],
    jobs: { total: 0, pending: 0, running: 0, done: 0, failed: 0 },
    workflows: [],
    projectCount: 0,
  });
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const load = useCallback(async () => {
    const [healthRes, enginesRes, jobsRes, workflowsRes, projectsRes] = await Promise.allSettled([
      fetch('/health').then(r => r.json()),
      fetch('/api/v1/engines/status').then(r => r.json()),
      fetch('/api/v1/jobs').then(r => r.json()),
      fetch('/api/v1/workflows').then(r => r.json()),
      fetch('/api/v1/projects').then(r => r.json()),
    ]);

    const apiStatus = healthRes.status === 'fulfilled'
      ? ((healthRes.value as { status: string }).status === 'ok' ? 'ok' : 'degraded')
      : 'down';

    const engines = enginesRes.status === 'fulfilled'
      ? ((enginesRes.value as { engines: EngineStatus[] }).engines ?? [])
      : [];

    const rawJobs = jobsRes.status === 'fulfilled'
      ? (jobsRes.value as { jobs?: Array<{ status: string }>; total?: number })
      : null;

    const jobList = rawJobs?.jobs ?? [];
    const jobs: JobStats = {
      total: rawJobs?.total ?? jobList.length,
      pending: jobList.filter((j: { status: string }) => j.status === 'pending').length,
      running: jobList.filter((j: { status: string }) => j.status === 'running').length,
      done: jobList.filter((j: { status: string }) => j.status === 'done').length,
      failed: jobList.filter((j: { status: string }) => j.status === 'failed').length,
    };

    const workflows = workflowsRes.status === 'fulfilled'
      ? ((workflowsRes.value as { workflows: WorkflowSummary[] }).workflows ?? [])
      : [];

    const projectCount = projectsRes.status === 'fulfilled'
      ? ((projectsRes.value as { total?: number; projects?: unknown[] }).total
          ?? (projectsRes.value as { projects?: unknown[] }).projects?.length ?? 0)
      : 0;

    setData({ apiStatus: apiStatus as DashboardData['apiStatus'], engines, jobs, workflows, projectCount });
    setLastRefresh(new Date());
  }, []);

  useEffect(() => { void load(); }, [load]);

  const onlineEngines = data.engines.filter(e => e.online).length;
  const totalEngines = data.engines.length || 7;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1.5rem' }}>
        <div>
          <div className="eyebrow">STUDIO DASHBOARD</div>
          <h2 style={{ margin: 0, fontSize: '1.6rem', fontFamily: 'Space Grotesk, sans-serif', letterSpacing: '-0.01em' }}>מרכז הפקה</h2>
        </div>
        <button onClick={() => void load()} style={{ background: 'transparent', border: '1px solid var(--border-hi)', color: 'var(--text-muted)', borderRadius: 8, padding: '0.4rem 0.9rem', cursor: 'pointer', fontSize: '0.8rem' }}>
          רענן · {lastRefresh.toLocaleTimeString('he-IL')}
        </button>
      </div>

      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
        {[
          {
            label: 'סטטוס API',
            value: data.apiStatus === 'loading' ? '...' : data.apiStatus === 'ok' ? 'פעיל' : data.apiStatus === 'degraded' ? 'חלקי' : 'לא זמין',
            color: data.apiStatus === 'ok' ? 'var(--green)' : data.apiStatus === 'degraded' ? 'var(--yellow)' : 'var(--red)',
          },
          { label: 'מנועים פעילים', value: `${onlineEngines} / ${totalEngines}`, color: onlineEngines === totalEngines ? 'var(--green)' : 'var(--yellow)' },
          { label: 'פרויקטים', value: data.projectCount, color: 'var(--accent)' },
          { label: 'משימות', value: data.jobs.total, color: 'var(--text)' },
          { label: 'פועל עכשיו', value: data.jobs.running, color: data.jobs.running > 0 ? 'var(--accent)' : 'var(--text-muted)' },
          { label: 'נכשלו', value: data.jobs.failed, color: data.jobs.failed > 0 ? 'var(--red)' : 'var(--text-muted)' },
          { label: 'Workflows', value: data.workflows.length, color: 'var(--accent2)' },
        ].map(({ label, value, color }) => (
          <div key={label} className="card" style={{ padding: '1rem' }}>
            <div className="stat-label">{label}</div>
            <div className="stat-value" style={{ fontSize: '1.6rem', color }}>{value}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        {/* Engine Status */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>מנועי AI</span>
            <Link to="/engines" style={{ color: 'var(--accent)', fontSize: '0.8rem', textDecoration: 'none' }}>כל המנועים ←</Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {data.engines.length === 0
              ? Array.from({ length: 7 }, (_, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ width: 80, height: 12, background: 'var(--surface2)', borderRadius: 4 }} />
                  <div style={{ width: 48, height: 18, background: 'var(--surface2)', borderRadius: 20 }} />
                </div>
              ))
              : data.engines.map(e => (
                <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.45rem 0', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <div style={{ width: 7, height: 7, borderRadius: '50%', background: e.online ? 'var(--green)' : 'var(--red)', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.875rem' }}>{ENGINE_LABELS[e.id] ?? e.id}</span>
                    {e.latencyMs > 0 && e.online && (
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>{e.latencyMs}ms</span>
                    )}
                  </div>
                  <span className={`badge ${e.online ? (e.status === 'ok' ? 'badge-green' : 'badge-yellow') : 'badge-red'}`} style={{ fontSize: '0.68rem' }}>
                    {e.online ? (e.status === 'ok' ? 'פעיל' : 'חלקי') : 'לא זמין'}
                  </span>
                </div>
              ))
            }
          </div>
        </div>

        {/* Workflows */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <span style={{ fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>ComfyUI Workflows</span>
            <span className="badge badge-violet" style={{ fontSize: '0.68rem' }}>{data.workflows.length} templates</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {data.workflows.length === 0
              ? <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>טוען workflows...</p>
              : data.workflows.map(w => (
                <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.45rem 0', borderBottom: '1px solid var(--border)' }}>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{w.title}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>{w.task}</div>
                  </div>
                  <span className={`badge ${w.output === 'video' ? 'badge-blue' : 'badge-violet'}`} style={{ fontSize: '0.68rem' }}>
                    {w.output === 'video' ? '🎬' : '🖼'} {w.output}
                  </span>
                </div>
              ))
            }
          </div>
        </div>
      </div>

      {/* Job progress bar */}
      {data.jobs.total > 0 && (
        <div className="card" style={{ marginTop: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>תור משימות</span>
            <Link to="/jobs" style={{ color: 'var(--accent)', fontSize: '0.8rem', textDecoration: 'none' }}>כל המשימות ←</Link>
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            {[
              { label: 'ממתין', val: data.jobs.pending, cls: 'badge-muted' },
              { label: 'פועל', val: data.jobs.running, cls: 'badge-yellow' },
              { label: 'הושלם', val: data.jobs.done, cls: 'badge-green' },
              { label: 'נכשל', val: data.jobs.failed, cls: 'badge-red' },
            ].map(({ label, val, cls }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className={`badge ${cls}`}>{val}</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{label}</span>
              </div>
            ))}
          </div>
          <div style={{ height: 6, background: 'var(--surface2)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 3,
              background: `linear-gradient(90deg, var(--green) ${(data.jobs.done / data.jobs.total) * 100}%, var(--accent) ${((data.jobs.done + data.jobs.running) / data.jobs.total) * 100}%, var(--surface2) 0)`,
            }} />
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.25rem', flexWrap: 'wrap' }}>
        <Link to="/projects" style={{ background: 'var(--accent)', color: '#0d0a00', padding: '0.6rem 1.2rem', borderRadius: 8, fontWeight: 700, textDecoration: 'none', fontSize: '0.875rem' }}>+ פרויקט חדש</Link>
        <Link to="/jobs" style={{ background: 'var(--surface2)', color: 'var(--text)', padding: '0.6rem 1.2rem', borderRadius: 8, fontWeight: 600, textDecoration: 'none', fontSize: '0.875rem', border: '1px solid var(--border)' }}>משימות</Link>
        <Link to="/engines" style={{ background: 'var(--surface2)', color: 'var(--text)', padding: '0.6rem 1.2rem', borderRadius: 8, fontWeight: 600, textDecoration: 'none', fontSize: '0.875rem', border: '1px solid var(--border)' }}>מנועים</Link>
      </div>
    </div>
  );
}
