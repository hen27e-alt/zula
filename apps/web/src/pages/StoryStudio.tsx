import { useState } from 'react';

type CreativeTask = 'story' | 'scene' | 'character' | 'dialogue';

interface ZulaJob {
  id: string;
  status: 'pending' | 'running' | 'done' | 'failed' | 'cancelled';
  output?: { content?: string; text?: string; provider?: string; model?: string };
  error?: string;
}

const TASKS: Array<{ value: CreativeTask; label: string; description: string; number: string }> = [
  { value: 'story', label: 'פיתוח סיפור', description: 'רעיון, עולם, עלילה וקשת דרמטית', number: '01' },
  { value: 'scene', label: 'כתיבת סצנה', description: 'פעולה, אווירה ודיאלוג קולנועי', number: '02' },
  { value: 'character', label: 'בניית דמות', description: 'מניעים, סתירות, עבר וקול אישי', number: '03' },
  { value: 'dialogue', label: 'דיאלוג', description: 'קול ייחודי וקצב דרמטי', number: '04' },
];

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
  const selectedTask = TASKS.find(item => item.value === task) ?? TASKS[0];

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
          input: { task, brief: brief.trim(), language, ...(genre.trim() ? { genre: genre.trim() } : {}), ...(tone.trim() ? { tone: tone.trim() } : {}) },
        }),
      });
      if (!response.ok) throw new Error((await response.text()).slice(0, 300) || 'לא ניתן ליצור משימה');
      const created = await response.json() as ZulaJob;
      setStatus('המשימה נכנסה לתור ההפקה');
      for (let attempt = 0; attempt < 600; attempt += 1) {
        await new Promise(resolve => setTimeout(resolve, 2000));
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
        setStatus(job.status === 'running' ? 'מנוע הכתיבה עובד על התוכן...' : 'ממתין לתור ההפקה...');
      }
      throw new Error('המשימה עדיין בתהליך. אפשר לבדוק אותה במסך תור ההפקה.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="writers-room" dir="rtl">
      <div className="writers-heading">
        <div>
          <div className="eyebrow">ZOULA STORY DEPARTMENT / 01</div>
          <h1>חדר הכותבים</h1>
          <p>כאן בונים את העולם, את הדמויות ואת הסיפור שמחזיק את הסרט.</p>
        </div>
        <div className="writers-heading-meta"><span className="live-dot" /> סביבת פיתוח יצירתי</div>
      </div>

      <div className="writers-intro">
        <div className="writers-intro-copy">
          <span className="writers-overline">FROM FIRST IDEA TO SCREENPLAY</span>
          <h2>לפני שהמצלמה נדלקת,<br /><em>הסיפור צריך לחיות.</em></h2>
          <p>פיתוח יצירתי עם מנוע AI, הקשר ברור ושליטה בתהליך. כל תוצאה היא בסיס לגרסה הבאה — לא דריסה של העבודה הקודמת.</p>
        </div>
        <div className="writers-intro-art" aria-hidden="true">
          <div className="writers-orbit orbit-a" /><div className="writers-orbit orbit-b" />
          <div className="writers-clapper"><span>ZOULA</span><small>STORY DEPARTMENT</small><i>SCENE 01 · TAKE 01</i></div>
          <span className="writers-art-index">CREATIVE WORKSPACE / 2026</span>
        </div>
      </div>

      <div className="writers-workspace">
        <div className="writers-form-panel">
          <div className="writers-panel-heading">
            <div><span className="eyebrow">CREATIVE BRIEF</span><h2>מה אנחנו יוצרים היום?</h2></div>
            <span className="writers-step-count">שלב 01 / 04</span>
          </div>

          <div className="creative-task-grid" role="group" aria-label="סוג היצירה">
            {TASKS.map(item => (
              <button key={item.value} type="button" className={task === item.value ? 'creative-task selected' : 'creative-task'} onClick={() => setTask(item.value)} aria-pressed={task === item.value}>
                <span className="creative-task-number">{item.number}</span>
                <strong>{item.label}</strong>
                <small>{item.description}</small>
              </button>
            ))}
          </div>

          <div className="writers-field">
            <label htmlFor="creative-brief">הבריף היצירתי</label>
            <span className="field-hint">תאר את הרעיון, הקונפליקט, העולם או הרגע שאתה רוצה לראות על המסך.</span>
            <textarea id="creative-brief" value={brief} onChange={event => setBrief(event.target.value)} rows={8} maxLength={12000} placeholder="לדוגמה: מותחן פסיכולוגי שמתרחש בעיירה מבודדת. בלילה אחד, כל התושבים מקבלים הודעה שמנבאת את מותם..." />
            <div className="textarea-footer"><span>הטקסט נשמר בעת יצירת המשימה</span><span>{brief.length.toLocaleString('he-IL')} / 12,000</span></div>
          </div>

          <div className="writers-options">
            <div className="writers-field">
              <label htmlFor="creative-language">שפת היצירה</label>
              <select id="creative-language" value={language} onChange={event => setLanguage(event.target.value)}>
                <option value="Hebrew">עברית</option><option value="English">English</option>
              </select>
            </div>
            <div className="writers-field">
              <label htmlFor="creative-genre">ז׳אנר</label>
              <input id="creative-genre" value={genre} onChange={event => setGenre(event.target.value)} placeholder="דרמה, מתח, מדע בדיוני..." />
            </div>
            <div className="writers-field">
              <label htmlFor="creative-tone">שפה קולנועית / טון</label>
              <input id="creative-tone" value={tone} onChange={event => setTone(event.target.value)} placeholder="ריאליסטי, אפל, פיוטי..." />
            </div>
          </div>

          <div className="writers-submit-row">
            <div className="writers-submit-note"><span className="secure-mark">✦</span> התוצאה תיווצר באמצעות מנוע הכתיבה המחובר לשרת.</div>
            <button className="writers-generate-button" type="button" onClick={() => void generate()} disabled={working || brief.trim().length < 3}>
              {working ? <><span className="button-spinner" /> יוצר...</> : <>התחל פיתוח <span>←</span></>}
            </button>
          </div>
          {status && <div className={result ? 'writers-status success' : 'writers-status'} role="status" aria-live="polite">{working && <span className="button-spinner" />}{status}</div>}
        </div>

        <aside className="writers-result-panel">
          <div className="writers-result-top"><div><span className="eyebrow">OUTPUT / REVISION 01</span><h2>תוצר היצירה</h2></div><span className="output-mark">✧</span></div>
          {result ? (
            <div className="writers-result-content">
              <div className="result-ready"><span /> טיוטה ראשונה מוכנה</div>
              <div className="result-text">{result}</div>
              {provider && <div className="result-provider">נוצר באמצעות: {provider}</div>}
            </div>
          ) : (
            <div className="writers-empty-result">
              <div className="empty-film-icon"><span /><span /><span /></div>
              <strong>הסיפור הבא שלך מתחיל כאן</strong>
              <p>לאחר יצירת המשימה, התוצאה תופיע באזור הזה. אפשר יהיה להמשיך ממנה לפיתוח ולגרסאות נוספות.</p>
              <div className="result-meta-list"><span><i>01</i> רעיון ותוכן</span><span><i>02</i> פיתוח ודיוק</span><span><i>03</i> גרסה לאישור</span></div>
            </div>
          )}
          <div className="writers-result-footer"><span>ZOULA CREATIVE ENGINE</span><span>{selectedTask.number} / 04</span></div>
        </aside>
      </div>
    </section>
  );
}
