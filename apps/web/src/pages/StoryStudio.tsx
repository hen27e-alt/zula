import { useState } from 'react';
import type { CSSProperties } from 'react';

type CreativeTask = 'story' | 'logline' | 'synopsis' | 'treatment' | 'outline' | 'beat_sheet' | 'series_bible' | 'screenplay' | 'scene' | 'character' | 'dialogue';

interface ZulaJob {
  id: string;
  status: 'pending' | 'running' | 'done' | 'failed' | 'cancelled';
  output?: { content?: string; text?: string; provider?: string; model?: string };
  error?: string;
}

const TASKS: Array<{ value: CreativeTask; label: string }> = [
  { value: 'story', label: 'פיתוח סיפור' },
  { value: 'logline', label: 'Logline — משפט עלילה' },
  { value: 'synopsis', label: 'תקציר עלילה' },
  { value: 'treatment', label: 'Treatment — מסמך פיתוח' },
  { value: 'outline', label: 'מבנה מערכות ועלילה' },
  { value: 'beat_sheet', label: 'Beat Sheet — פעימות סיפור' },
  { value: 'series_bible', label: 'Series Bible — תנ״ך סדרה' },
  { value: 'screenplay', label: 'תסריט מובנה' },
  { value: 'scene', label: 'כתיבת סצנה' },
  { value: 'character', label: 'בניית דמות' },
  { value: 'dialogue', label: 'כתיבת דיאלוג' },
];

const inputStyle: CSSProperties = {
  width: '100%', boxSizing: 'border-box', background: '#111827', color: '#f8fafc',
  border: '1px solid #334155', borderRadius: 10, padding: '0.8rem 0.9rem', fontSize: '0.95rem',
};

export function StoryStudio() {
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
    setWorking(true);
    setResult('');
    setProvider('');
    setStatus('יוצר משימה...');
    try {
      const response = await fetch('/api/v1/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          engine: 'story',
          priority: 'normal',
          input: { task, brief: brief.trim(), language, ...(genre ? { genre } : {}), ...(tone ? { tone } : {}) },
        }),
      });
      if (!response.ok) throw new Error((await response.text()).slice(0, 300) || 'לא ניתן ליצור משימה');
      const created = await response.json() as ZulaJob;
      setStatus('המשימה נכנסה לתור. ממתין לתוצאה...');

      for (let attempt = 0; attempt < 600; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const check = await fetch(`/api/v1/jobs/${encodeURIComponent(created.id)}`);
        if (!check.ok) throw new Error('לא ניתן לקרוא את מצב המשימה');
        const job = await check.json() as ZulaJob;
        if (job.status === 'done') {
          setResult(job.output?.content ?? job.output?.text ?? 'המשימה הסתיימה ללא טקסט פלט.');
          setProvider([job.output?.provider, job.output?.model].filter(Boolean).join(' · '));
          setStatus('היצירה הושלמה');
          return;
        }
        if (job.status === 'failed') throw new Error(job.error ?? 'היצירה נכשלה');
        if (job.status === 'cancelled') throw new Error('המשימה בוטלה');
        setStatus(job.status === 'running' ? 'ZOULA כותבת עכשיו...' : 'ממתין לתור...');
      }
      throw new Error('המשימה עדיין בתהליך. אפשר לבדוק אותה במסך המשימות.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setWorking(false);
    }
  }

  return (
    <section style={{ direction: 'rtl', color: '#e5e7eb', maxWidth: 1100, margin: '0 auto' }}>
      <header style={{ marginBottom: '1.5rem' }}>
        <div style={{ color: '#38bdf8', fontSize: '0.8rem', letterSpacing: '0.12em', fontWeight: 700 }}>ZOULA CREATIVE ENGINE</div>
        <h1 style={{ margin: '0.4rem 0', fontSize: '1.8rem', color: '#f8fafc' }}>חדר הכותבים</h1>
        <p style={{ margin: 0, color: '#94a3b8' }}>פיתוח רעיונות, עלילות, דמויות, מסמכי סדרה, תסריטים וסצנות בעברית ובאנגלית.</p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.1fr) minmax(280px, 0.9fr)', gap: '1rem' }}>
        <div style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 16, padding: '1.25rem' }}>
          <label style={{ display: 'block', marginBottom: 8, color: '#cbd5e1' }}>סוג היצירה</label>
          <select value={task} onChange={(e) => setTask(e.target.value as CreativeTask)} style={{ ...inputStyle, marginBottom: 16 }}>
            {TASKS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>

          <label style={{ display: 'block', marginBottom: 8, color: '#cbd5e1' }}>הבריף שלך</label>
          <textarea
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            rows={9}
            maxLength={12000}
            placeholder="תאר את הרעיון, הדמויות, הקונפליקט, העולם או הסצנה שאתה רוצה לפתח..."
            style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.7, marginBottom: 16 }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 8, color: '#cbd5e1' }}>שפה</label>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} style={inputStyle}>
                <option value="Hebrew">עברית</option>
                <option value="English">English</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 8, color: '#cbd5e1' }}>ז׳אנר</label>
              <input value={genre} onChange={(e) => setGenre(e.target.value)} placeholder="דרמה, מתח, קומדיה..." style={inputStyle} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 8, color: '#cbd5e1' }}>טון</label>
              <input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="ריאליסטי, אפל, פיוטי..." style={inputStyle} />
            </div>
          </div>

          <button
            onClick={() => void generate()}
            disabled={working || brief.trim().length < 3}
            style={{
              marginTop: 18, width: '100%', border: 0, borderRadius: 10, padding: '0.9rem',
              color: '#fff', fontWeight: 700, fontSize: '1rem',
              background: working ? '#475569' : '#2563eb', cursor: working ? 'wait' : 'pointer',
            }}
          >
            {working ? 'ZOULA עובדת...' : 'התחל יצירה'}
          </button>
          {status && <p role="status" style={{ color: result ? '#86efac' : '#93c5fd', marginBottom: 0 }}>{status}</p>}
        </div>

        <div style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 16, padding: '1.25rem', minHeight: 420 }}>
          <h2 style={{ marginTop: 0, color: '#f8fafc', fontSize: '1.1rem' }}>תוצר הכתיבה</h2>
          {result ? (
            <>
              <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.9, color: '#e2e8f0', fontSize: '1rem' }}>{result}</div>
              {provider && <p style={{ color: '#64748b', fontSize: '0.75rem', borderTop: '1px solid #334155', paddingTop: 12, marginTop: 20 }}>{provider}</p>}
            </>
          ) : (
            <div style={{ color: '#64748b', minHeight: 320, display: 'grid', placeItems: 'center', textAlign: 'center', lineHeight: 1.8 }}>
              התוצר שייווצר יופיע כאן.<br />העבודה נשמרת במערכת המשימות של ZOULA.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
