import { useEffect, useRef, useState, useMemo } from 'react';
import { Layers, CheckCircle, XCircle, Clock, Circle, Radio, Search, RefreshCw, X } from 'lucide-react';
import type { Job } from '@zula/contracts';
import { useToast } from '../components/Toast.js';

type Filter = 'all' | 'running' | 'done' | 'failed' | 'pending';

const STATUS_META: Record<string, { label: string; badge: string; icon: React.ReactNode }> = {
  pending:   { label: 'ממתין', badge: 'badge-muted',   icon: <Circle size={12} /> },
  running:   { label: 'פועל',  badge: 'badge-yellow',  icon: <Clock size={12} /> },
  done:      { label: 'הושלם', badge: 'badge-green',   icon: <CheckCircle size={12} /> },
  failed:    { label: 'נכשל',  badge: 'badge-red',     icon: <XCircle size={12} /> },
  cancelled: { label: 'בוטל',  badge: 'badge-muted',   icon: <X size={12} /> },
};

export function Jobs() {
  const toast = useToast();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const esRef = useRef<EventSource | null>(null);

  const loadJobs = () => {
    setLoading(true);
    fetch('/api/v1/jobs')
      .then(r => r.json())
      .then((d: { jobs?: Job[] }) => { setJobs(d.jobs ?? []); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => { loadJobs(); }, []);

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
      } catch { /* ignore */ }
    });
    return () => { es.close(); esRef.current = null; setLive(false); };
  }, []);

  const filtered = useMemo(() => {
    let list = jobs;
    if (filter !== 'all') list = list.filter(j => j.status === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(j => j.id.toLowerCase().includes(q) || (j.engine ?? '').toLowerCase().includes(q));
    }
    return list;
  }, [jobs, filter, search]);

  const counts = useMemo(() => ({
    all: jobs.length,
    running: jobs.filter(j => j.status === 'running').length,
    done:    jobs.filter(j => j.status === 'done').length,
    failed:  jobs.filter(j => j.status === 'failed').length,
    pending: jobs.filter(j => j.status === 'pending').length,
  }), [jobs]);

  async function cancelJob(id: string) {
    try {
      const r = await fetch(`/api/v1/jobs/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
      if (!r.ok) throw new Error();
      setJobs(p => p.map(j => j.id === id ? { ...j, status: 'cancelled' as Job['status'] } : j));
      toast('משימה בוטלה', 'info');
    } catch { toast('שגיאה בביטול', 'error'); }
  }

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all',     label: `הכל (${counts.all})` },
    { key: 'running', label: `פועל (${counts.running})` },
    { key: 'pending', label: `ממתין (${counts.pending})` },
    { key: 'done',    label: `הושלם (${counts.done})` },
    { key: 'failed',  label: `נכשל (${counts.failed})` },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-header-left">
          <span className="eyebrow"><Layers size={12} /> תור עבודה</span>
          <h1 className="page-title">משימות</h1>
          <p className="page-desc">{jobs.length} משימות סה"כ</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '12px', color: live ? 'var(--green)' : 'var(--text-muted)' }}>
            <Radio size={12} />{live ? 'עדכונים חיים' : 'לא מחובר'}
          </span>
          <button className="btn btn-secondary" onClick={loadJobs}>
            <RefreshCw size={14} style={loading ? { animation: 'spin 0.7s linear infinite' } : {}} /> רענן
          </button>
        </div>
      </div>

      <div className="filter-pills">
        {FILTERS.map(f => (
          <button key={f.key} className={`filter-pill${filter === f.key ? ' active' : ''}`} onClick={() => setFilter(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="search-wrap" style={{ marginBottom: '1.25rem', maxWidth: 340 }}>
        <Search size={14} />
        <input className="form-input search-input" placeholder="חיפוש לפי מזהה או מנוע..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {[1,2,3].map(i => <div key={i} className="skeleton-card"><div className="skeleton skel-title" /><div className="skeleton skel-line" style={{ width: '40%' }} /></div>)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card"><div className="empty-state">
          <div className="empty-icon"><Layers size={24} /></div>
          <div className="empty-title">{search || filter !== 'all' ? 'אין תוצאות' : 'אין משימות עדיין'}</div>
          <div className="empty-desc">משימות שתצור יופיעו כאן</div>
        </div></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>מזהה</th><th>מנוע</th><th>סטטוס</th><th>נוצר</th><th></th></tr></thead>
            <tbody>
              {filtered.map(j => {
                const meta = STATUS_META[j.status] ?? STATUS_META['pending']!;
                return (
                  <tr key={j.id}>
                    <td><code style={{ fontSize: '11px' }}>{j.id.slice(0, 8)}…</code></td>
                    <td style={{ color: 'var(--text)', fontWeight: 500 }}>{j.engine ?? '—'}</td>
                    <td>
                      <span className={`badge ${meta.badge}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                        {meta.icon}{meta.label}
                      </span>
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{j.created_at ? new Date(j.created_at).toLocaleString('he-IL') : '—'}</td>
                    <td>
                      {(j.status === 'pending' || j.status === 'running') && (
                        <button className="btn btn-danger btn-sm" onClick={() => void cancelJob(j.id)}>
                          <X size={12} /> בטל
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
