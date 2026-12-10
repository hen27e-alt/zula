import React, { useEffect, useState } from 'react';
import type { Job } from '@zula/contracts';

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

  useEffect(() => {
    fetch('/api/v1/jobs')
      .then(r => r.json())
      .then((d: { jobs: Job[] }) => { setJobs(d.jobs); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <p>טוען...</p>;

  return (
    <div>
      <h2 className="page-title">משימות</h2>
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
