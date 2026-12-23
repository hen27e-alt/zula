import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.js';

interface Stats { jobs: number; engines: number; apiStatus: string }

export function Dashboard() {
  const [stats, setStats] = useState<Stats>({ jobs: 0, engines: 7, apiStatus: 'בדיקה...' });

  useEffect(() => {
    fetch('/health')
      .then(r => r.json())
      .then((d: { status: string }) => setStats(s => ({ ...s, apiStatus: d.status === 'ok' ? 'פעיל' : 'שגיאה' })))
      .catch(() => setStats(s => ({ ...s, apiStatus: 'לא זמין' })));

    apiFetch('/api/v1/jobs')
      .then(r => r.json())
      .then((d: { total: number }) => setStats(s => ({ ...s, jobs: d.total })))
      .catch(() => null);
  }, []);

  return (
    <div>
      <h2 className="page-title">לוח בקרה</h2>
      <div className="grid grid-2">
        <div className="card">
          <div className="stat-label">סטטוס API</div>
          <div className="stat-value" style={{ fontSize: '1.2rem' }}>
            <span className={`badge ${stats.apiStatus === 'פעיל' ? 'badge-green' : 'badge-red'}`}>
              {stats.apiStatus}
            </span>
          </div>
        </div>
        <div className="card">
          <div className="stat-label">משימות</div>
          <div className="stat-value">{stats.jobs}</div>
        </div>
        <div className="card">
          <div className="stat-label">מנועי AI</div>
          <div className="stat-value">{stats.engines}</div>
        </div>
      </div>
    </div>
  );
}
