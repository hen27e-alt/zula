import React, { useEffect, useRef, useState } from 'react';
import type { Job } from '@zula/contracts';
import { apiFetch } from '../lib/api.js';

const statusLabel: Record<string, string> = {
  pending: 'ממתין',
  running: 'פועל',
  done: 'הושלם',
  failed: 'נכשל',
};

const statusBadge: Record<string, string> = {
  pending: 'badge-muted',
  running: 'badge-yellow',
  done: 'badge-green',
  failed: 'badge-red',
};

export function Jobs() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    apiFetch('/api/v1/jobs')
      .then(r => r.json())
      .then((d: { jobs: Job[] }) => { setJobs(d.jobs); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  // SSE live updates
  useEffect(() => {
    const es = new EventSource('/api/v1/events/stream');
    esRef.current = es;

    es.addEventListener('open', () => setLive(true));
    es.addEventListener('error', () => setLive(false));

    es.addEventListener('job.update', (e: MessageEvent) => {
      try {
        const { jobId, status, data } = JSON.parse(e.data) as { jobId: string; status: string; data: Job };
        setJobs(prev => {
          const idx = prev.findIndex(j => j.id === jobId);
          if (idx === -1) return status === 'created' ? [data, ...prev] : prev;
          const updated = [...prev];
          updated[idx] = { ...updated[idx], ...data, status: data.status ?? status };
          return updated;
        });
      } catch { /* ignore malformed */ }
    });

    return () => { es.close(); esRef.current = null; setLive(false); };
  }, []);

  if (loading) return <p>טוען...</p>;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
        <h2 className="page-title" style={{ margin: 0 }}>משימות</h2>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
          fontSize: '0.75rem', color: live ? 'var(--success)' : 'var(--text-muted)',
        }}>
          <span style={{
            width: 8, height: 8, borderRadius: '50%',
            background: live ? 'var(--success)' : 'var(--text-muted)',
            display: 'inline-block',
          }} />
          {live ? 'עדכונים חיים' : 'לא מחובר'}
        </span>
      </div>

      <div className="card">
        {jobs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>אין משימות עדיין</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>מזהה</th>
                <th>מנוע</th>
                <th>סטטוס</th>
                <th>נוצר</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map(j => (
                <tr key={j.id}>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{j.id.slice(0, 8)}…</td>
                  <td>{j.engine}</td>
                  <td><span className={`badge ${statusBadge[j.status] ?? 'badge-muted'}`}>{statusLabel[j.status] ?? j.status}</span></td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{new Date(j.created_at).toLocaleString('he-IL')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
