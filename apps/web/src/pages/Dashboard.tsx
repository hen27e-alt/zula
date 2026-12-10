import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

interface JobItem { id: string; engine: string; status: string; created_at: string; }
interface Stats { api: 'checking' | 'online' | 'offline'; jobs: number; running: number; completed: number; }
const statusText: Record<string, string> = { pending: 'בתור', running: 'בעבודה', done: 'הושלם', failed: 'נכשל', cancelled: 'בוטל' };
const engineText: Record<string, string> = { story: 'תסריט וסיפור', image: 'יצירת תמונה', video: 'יצירת וידאו', voice: 'קול ודיבוב', lipsync: 'סנכרון שפתיים', editing: 'עריכה', quality: 'בקרת איכות' };

export function Dashboard() {
  const [stats, setStats] = useState<Stats>({ api: 'checking', jobs: 0, running: 0, completed: 0 });
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch('/health').then(r => { if (!r.ok) throw new Error('health'); return r.json(); }),
      fetch('/api/v1/jobs').then(r => { if (!r.ok) throw new Error('jobs'); return r.json(); }),
    ]).then(([health, data]) => {
      if (!alive) return;
      const items = (data.jobs ?? []) as JobItem[];
      setJobs(items.slice(0, 5));
      setStats({ api: health.status === 'ok' ? 'online' : 'offline', jobs: data.total ?? items.length, running: items.filter(j => j.status === 'running').length, completed: items.filter(j => j.status === 'done').length });
      setLoaded(true);
    }).catch(() => { if (alive) { setStats(s => ({ ...s, api: 'offline' })); setLoaded(true); } });
    return () => { alive = false; };
  }, []);
  const apiLabel = stats.api === 'online' ? 'השרת מחובר' : stats.api === 'offline' ? 'השרת לא זמין' : 'בודק חיבור';
  return <div className="dashboard-page">
    <section className="welcome-row"><div><div className="eyebrow">THE CREATIVE PRODUCTION SPACE</div><h1>כל סיפור מתחיל בפריים הראשון.</h1><p>ברוך הבא ל-ZOULA — סביבת העבודה לפיתוח והפקת תוכן קולנועי בעזרת AI.</p></div><Link className="primary-button" to="/story"><span>＋</span> התחל יצירה חדשה</Link></section>
    <section className="hero-panel">
      <div className="hero-copy"><div className="hero-kicker"><span className="hero-kicker-dot" /> YOUR NEXT STORY STARTS HERE</div><h2>מרעיון גולמי<br /><em>לעולם קולנועי שלם.</em></h2><p>פיתוח עלילה, דמויות, סצנות ושפה חזותית — במקום אחד, בתהליך עבודה שמחבר בין כתיבה, יצירה והפקה.</p><Link to="/story" className="hero-link">כניסה לחדר הכותבים <span>←</span></Link></div>
      <div className="hero-art" aria-hidden="true"><div className="art-ring ring-one" /><div className="art-ring ring-two" /><div className="art-core"><span>ZOULA</span><small>STORY · IMAGE · MOTION</small></div><div className="art-caption">01 / CREATE A WORLD</div></div>
    </section>
    <section className="section-block">
      <div className="section-heading"><div><div className="eyebrow">SYSTEM OVERVIEW</div><h2>מצב סביבת ההפקה</h2></div><span className={'connection-pill ' + (stats.api === 'online' ? 'is-online' : stats.api === 'offline' ? 'is-offline' : '')}><i />{apiLabel}</span></div>
      <div className="stats-grid">
        <div className="stat-card"><span className="stat-icon">▤</span><div className="stat-label">משימות שנוצרו</div><div className="stat-number">{stats.jobs}</div><div className="stat-foot">נתונים מהשרת</div></div>
        <div className="stat-card"><span className="stat-icon">◌</span><div className="stat-label">בתהליך עבודה</div><div className="stat-number">{stats.running}</div><div className="stat-foot">משימות פעילות</div></div>
        <div className="stat-card"><span className="stat-icon">✓</span><div className="stat-label">הפקות שהושלמו</div><div className="stat-number">{stats.completed}</div><div className="stat-foot">לפי היסטוריית המשימות</div></div>
        <div className="stat-card"><span className="stat-icon">◈</span><div className="stat-label">מנועים במערכת</div><div className="stat-number">7</div><div className="stat-foot">זמינות נבדקת במסך המנועים</div></div>
      </div>
    </section>
    <section className="lower-grid">
      <div className="panel-card"><div className="panel-heading"><div><div className="eyebrow">PRODUCTION PIPELINE</div><h2>מסלול היצירה</h2></div><span className="muted-label">מפת עבודה</span></div>
        <div className="pipeline-list">
          <div className="pipeline-item"><div className="pipeline-number">01</div><div className="pipeline-icon">✎</div><div className="pipeline-copy"><strong>פיתוח סיפור ותסריט</strong><small>עולם, עלילה, דמויות ודיאלוגים</small></div><span className="pipeline-state active">זמין חלקית</span></div>
          <div className="pipeline-item"><div className="pipeline-number">02</div><div className="pipeline-icon">▧</div><div className="pipeline-copy"><strong>תכנון חזותי ו-Storyboard</strong><small>עיצוב שפה, לוקיישנים ופריימים</small></div><span className="pipeline-state planned">בפיתוח</span></div>
          <div className="pipeline-item"><div className="pipeline-number">03</div><div className="pipeline-icon">▶</div><div className="pipeline-copy"><strong>יצירת תמונה ווידאו</strong><small>הפקת שוטים באמצעות מודלים</small></div><span className="pipeline-state planned">בפיתוח</span></div>
          <div className="pipeline-item"><div className="pipeline-number">04</div><div className="pipeline-icon">♫</div><div className="pipeline-copy"><strong>קול, עריכה וסאונד</strong><small>קריינות, מוזיקה, סנכרון וגימור</small></div><span className="pipeline-state planned">בפיתוח</span></div>
          <div className="pipeline-item"><div className="pipeline-number">05</div><div className="pipeline-icon">◎</div><div className="pipeline-copy"><strong>בקרת איכות וייצוא</strong><small>רציפות, בדיקות ותוצר סופי</small></div><span className="pipeline-state planned">בפיתוח</span></div>
        </div><p className="honesty-note">המסלול מציג את מפת המוצר. שלבים שמסומנים "בפיתוח" עדיין אינם מוצגים כמנועים פעילים.</p>
      </div>
      <div className="panel-card activity-card"><div className="panel-heading"><div><div className="eyebrow">RECENT ACTIVITY</div><h2>פעילות אחרונה</h2></div><Link to="/jobs" className="text-link">כל המשימות ←</Link></div>
        {!loaded ? <div className="empty-activity">טוען נתונים מהשרת…</div> : jobs.length ? <div className="activity-list">{jobs.map(job => <div className="activity-item" key={job.id}><span className="activity-mark">◈</span><div><strong>{engineText[job.engine] ?? job.engine}</strong><small>{new Date(job.created_at).toLocaleString('he-IL')}</small></div><span className={'job-status status-' + job.status}>{statusText[job.status] ?? job.status}</span></div>)}</div> : <div className="empty-activity"><div className="empty-icon">✧</div><strong>עוד לא נוצרו משימות</strong><span>היצירה הראשונה שלך תופיע כאן.</span><Link to="/story" className="text-link">לפתיחת חדר הכותבים ←</Link></div>}
      </div>
    </section>
  </div>;
}
