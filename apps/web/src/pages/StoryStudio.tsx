import { useState } from 'react';
import { PenTool, Wand2, FileText, User, MessageSquare, Layers } from 'lucide-react';
import { useToast } from '../components/Toast.js';

type CreativeTask = 'story' | 'scene' | 'character' | 'dialogue';

interface ZulaJob {
  id: string;
  status: 'pending' | 'running' | 'done' | 'failed' | 'cancelled';
  output?: { content?: string; text?: string; provider?: string; model?: string };
  error?: string;
}

const TASKS: Array<{ value: CreativeTask; label: string; icon: React.ReactNode; desc: string }> = [
  { value: 'story',     label: 'כתיבת סיפור',  icon: <FileText size={15} />,     desc: 'פיתוח עלילה מלאה' },
  { value: 'scene',     label: 'כתיבת סצנה',   icon: <Layers size={15} />,       desc: 'סצנה ספציפית' },
  { value: 'character', label: 'בניית דמות',   icon: <User size={15} />,         desc: 'פרופיל דמות מעמיק' },
  { value: 'dialogue',  label: 'כתיבת דיאלוג', icon: <MessageSquare size={15} />, desc: 'שיחה בין דמויות' },
];

export function StoryStudio() {
  const toast = useToast();
  const [task, setTask] = useState<CreativeTask>('story');
  const [brief, setBrief] = useState('');
  const [language, setLanguage] = useState('Hebrew');
  const [genre, setGenre] = useState('');
  const [tone, setTone] = useState('');
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState('');
  const [result, setResult] = useState('');
  const [provider, setProvider] = useState('');

  async function generate() {
    if (brief.trim().length < 3 || working) return;
    setWorking(true); setResult(''); setProvider(''); setStatus('יוצר משימה...');
    try {
      const response = await fetch('/api/v1/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engine: 'story', priority: 'normal',
          input: { task, brief: brief.trim(), language, ...(genre ? { genre } : {}), ...(tone ? { tone } : {}) },
        }),
      });
      if (!response.ok) throw new Error((await response.text()).slice(0, 300) || 'לא ניתן ליצור משימה');
      const created = await response.json() as ZulaJob;
      setStatus('המשימה נכנסה לתור. ממתין לתוצאה...');

      for (let attempt = 0; attempt < 600; attempt++) {
        await new Promise(r => setTimeout(r, 2000));
        const check = await fetch(`/api/v1/jobs/${encodeURIComponent(created.id)}`);
        if (!check.ok) throw new Error('לא ניתן לקרוא את מצב המשימה');
        const job = await check.json() as ZulaJob;
        if (job.status === 'done') {
          setResult(job.output?.content ?? job.output?.text ?? 'המשימה הסתיימה ללא טקסט פלט.');
          setProvider([job.output?.provider, job.output?.model].filter(Boolean).join(' · '));
          setStatus('היצירה הושלמה');
          toast('היצירה הושלמה', 'success');
          return;
        }
        if (job.status === 'failed') throw new Error(job.error ?? 'היצירה נכשלה');
        if (job.status === 'cancelled') throw new Error('המשימה בוטלה');
        setStatus(job.status === 'running' ? 'ZOULA כותבת עכשיו...' : 'ממתין לתור...');
      }
      throw new Error('המשימה עדיין בתהליך. אפשר לבדוק אותה במסך המשימות.');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setStatus(msg); toast(msg, 'error');
    } finally { setWorking(false); }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-header-left">
          <span className="eyebrow"><PenTool size={12} /> ZOULA CREATIVE ENGINE</span>
          <h1 className="page-title">חדר הכותבים</h1>
          <p className="page-desc">פיתוח סיפורים, דמויות, סצנות ודיאלוגים בעברית ובאנגלית.</p>
        </div>
      </div>

      {/* Task selector pills */}
      <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {TASKS.map(t => (
          <button
            key={t.value}
            onClick={() => setTask(t.value)}
            className={task === t.value ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ gap: '0.5rem' }}
          >
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      <div className="grid-2" style={{ gap: '1.5rem' }}>
        {/* Input panel */}
        <div className="card">
          <div className="section-title" style={{ marginBottom: '1rem' }}>
            <Wand2 size={15} /> הבריף
          </div>

          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label">הרעיון שלך</label>
            <textarea
              className="form-textarea"
              value={brief}
              onChange={e => setBrief(e.target.value)}
              rows={9}
              maxLength={12000}
              placeholder="תאר את הרעיון, הדמויות, הקונפליקט, העולם או הסצנה שאתה רוצה לפתח..."
            />
            <div style={{ fontSize: '11px', color: 'var(--text-dim)', textAlign: 'left' }}>{brief.length}/12000</div>
          </div>

          <div className="grid-2" style={{ gap: '0.75rem', marginBottom: '1rem' }}>
            <div className="form-group">
              <label className="form-label">שפה</label>
              <select className="form-select" value={language} onChange={e => setLanguage(e.target.value)}>
                <option value="Hebrew">עברית</option>
                <option value="English">English</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">ז׳אנר</label>
              <input className="form-input" value={genre} onChange={e => setGenre(e.target.value)} placeholder="דרמה, מתח, קומדיה..." />
            </div>
            <div className="form-group">
              <label className="form-label">טון</label>
              <input className="form-input" value={tone} onChange={e => setTone(e.target.value)} placeholder="ריאליסטי, אפל, פיוטי..." />
            </div>
          </div>

          <button className="btn btn-primary" onClick={() => void generate()} disabled={working || brief.trim().length < 3} style={{ width: '100%', justifyContent: 'center', padding: '0.75rem' }}>
            <Wand2 size={15} />{working ? 'ZOULA עובדת...' : 'התחל יצירה'}
          </button>

          {status && (
            <div className={`alert ${result ? 'alert-success' : working ? 'alert-info' : 'alert-warn'}`} style={{ marginTop: '0.75rem' }}>
              {status}
            </div>
          )}
        </div>

        {/* Output panel */}
        <div className="card" style={{ minHeight: 420, display: 'flex', flexDirection: 'column' }}>
          <div className="section-title" style={{ marginBottom: '1rem' }}>
            <FileText size={15} /> תוצר הכתיבה
          </div>
          {result ? (
            <div style={{ flex: 1, overflow: 'auto' }}>
              <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.9, color: 'var(--text)', fontSize: '14px' }}>{result}</div>
              {provider && (
                <div className="divider" />
              )}
              {provider && <p style={{ color: 'var(--text-muted)', fontSize: '11px', fontFamily: 'var(--font-mono)' }}>{provider}</p>}
            </div>
          ) : (
            <div className="empty-state" style={{ flex: 1 }}>
              <div className="empty-icon"><FileText size={24} /></div>
              <div className="empty-title">הפלט יופיע כאן</div>
              <div className="empty-desc">העבודה נשמרת במערכת המשימות של ZOULA.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
