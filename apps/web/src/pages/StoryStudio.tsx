import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { apiFetch } from '../lib/api.js';

type CreativeTask = 'story' | 'logline' | 'synopsis' | 'treatment' | 'outline' | 'beat_sheet' | 'series_bible' | 'screenplay' | 'story_review' | 'continuity_review' | 'scene' | 'character' | 'dialogue';

interface ZulaJob {
  id: string;
  status: 'created' | 'validated' | 'queued' | 'claimed' | 'processing' | 'validating' | 'completed' | 'failed' | 'cancelled' | 'needs_revision' | 'budget_exceeded';
  result?: { content?: string; text?: string; provider?: string; model?: string; structured?: Record<string, unknown> };
  error?: string;
}

interface CreativeProject {
  id: string;
  workspace_id: string;
  title: string;
  kind: string;
}

type ProjectKind = 'film' | 'series' | 'short_film' | 'commercial' | 'brand_video' | 'music_video' | 'youtube' | 'documentary' | 'social_campaign' | 'motion_graphics' | 'other';

interface JobAttemptInfo { error_code?: string; safe_error_message?: string }

interface AuthContext {
  workspace_memberships: Array<{ workspace_id: string; workspace_name: string; role: string }>;
}

interface ProjectDocumentRecord {
  document: { id: string; kind: string; title: string; language: string };
  current_version: { version: number; content: Record<string, unknown>; content_text?: string } | null;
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
  { value: 'story_review', label: 'ביקורת תסריט ועריכה סיפורית' },
  { value: 'continuity_review', label: 'בדיקת רציפות והמשכיות' },
  { value: 'scene', label: 'כתיבת סצנה' },
  { value: 'character', label: 'בניית דמות' },
  { value: 'dialogue', label: 'כתיבת דיאלוג' },
];

function formatStructuredContent(value: unknown, depth = 0): string {
  const indent = '  '.repeat(depth);
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return value.map((item, index) => {
      const rendered = formatStructuredContent(item, depth + 1);
      return `${indent}${index + 1}. ${rendered.trim()}`;
    }).join('\n');
  }
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).map(([key, item]) => {
      const label = key.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
      const rendered = formatStructuredContent(item, depth + 1);
      return `${indent}${label}\n${rendered}`;
    }).join('\n\n');
  }
  return `${indent}${String(value)}`;
}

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
  const [projects, setProjects] = useState<CreativeProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [workspaceId, setWorkspaceId] = useState('');
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectKind, setNewProjectKind] = useState<ProjectKind>('series');
  const [projectBusy, setProjectBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProjectContext() {
      try {
        const [projectResponse, meResponse] = await Promise.all([
          apiFetch('/api/v1/projects'),
          apiFetch('/api/v1/auth/me'),
        ]);
        if (!projectResponse.ok || !meResponse.ok) throw new Error('לא ניתן לטעון את הפרויקטים');
        const projectBody = await projectResponse.json() as { projects: CreativeProject[] };
        const me = await meResponse.json() as AuthContext;
        if (!active) return;
        const available = projectBody.projects ?? [];
        setProjects(available);
        setSelectedProjectId(available[0]?.id ?? '');
        setWorkspaceId(me.workspace_memberships?.[0]?.workspace_id ?? '');
      } catch {
        if (active) setStatus('יש להתחבר ולוודא שסביבת העבודה הוקמה לפני יצירה.');
      }
    }
    void loadProjectContext();
    return () => { active = false; };
  }, []);

  async function createProject() {
    if (!newProjectTitle.trim() || !workspaceId || projectBusy) return;
    setProjectBusy(true);
    setStatus('יוצר פרויקט...');
    try {
      const response = await apiFetch('/api/v1/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: workspaceId,
          title: newProjectTitle.trim(),
          kind: newProjectKind,
          primary_language: language === 'Hebrew' ? 'he' : 'en',
          languages: [language === 'Hebrew' ? 'he' : 'en'],
        }),
      });
      if (!response.ok) throw new Error((await response.text()).slice(0, 300) || 'לא ניתן ליצור פרויקט');
      const project = await response.json() as CreativeProject;
      setProjects(previous => [project, ...previous]);
      setSelectedProjectId(project.id);
      setNewProjectTitle('');
      setStatus('הפרויקט נוצר ונבחר.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
    } finally {
      setProjectBusy(false);
    }
  }

  async function generate() {
    if (brief.trim().length < 3 || working) return;
    if (!selectedProjectId) { setStatus('בחר פרויקט או צור פרויקט חדש לפני היצירה.'); return; }
    const projectId = selectedProjectId;
    setWorking(true);
    setResult('');
    setProvider('');
    setStatus('יוצר משימה...');
    try {
      let projectContext = '';
      let projectDocuments: ProjectDocumentRecord[] = [];
      const contextResponse = await apiFetch(`/api/v1/projects/${encodeURIComponent(projectId)}/documents`);
      if (contextResponse.ok) {
        const contextBody = await contextResponse.json() as { documents: ProjectDocumentRecord[] };
        projectDocuments = contextBody.documents ?? [];
        projectContext = projectDocuments.slice(0, 8).map(item => {
          const version = item.current_version;
          const body = version?.content_text ?? JSON.stringify(version?.content ?? {});
          return `[${item.document.kind} | ${item.document.title} | v${version?.version ?? 0}]\n${body}`;
        }).join('\n\n').slice(0, 7000);
      }
      const response = await apiFetch('/api/v1/production-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId,
          engine: 'story',
          operation: `creative.${task}`,
          idempotency_key: crypto.randomUUID(),
          input: { task, brief: brief.trim(), language, ...(genre ? { genre } : {}), ...(tone ? { tone } : {}), ...(projectContext ? { context: `Existing project documents (treat as drafts unless explicitly approved):\n${projectContext}` } : {}) },
        }),
      });
      if (!response.ok) throw new Error((await response.text()).slice(0, 300) || 'לא ניתן ליצור משימה');
      const createdBody = await response.json() as { job: ZulaJob };
      const created = createdBody.job;
      setStatus('המשימה נכנסה לתור. ממתין לתוצאה...');

      for (let attempt = 0; attempt < 600; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const check = await apiFetch(`/api/v1/production-jobs/${encodeURIComponent(created.id)}`);
        if (!check.ok) throw new Error('לא ניתן לקרוא את מצב המשימה');
        const job = await check.json() as ZulaJob;
        if (job.status === 'completed') {
          setResult(job.result?.structured ? formatStructuredContent(job.result.structured) : job.result?.content ?? job.result?.text ?? 'המשימה הסתיימה ללא טקסט פלט.');
          setProvider([job.result?.provider, job.result?.model].filter(Boolean).join(' · '));
          if (job.result?.structured) {
            const documentKind: Record<CreativeTask, string> = {
              story: 'synopsis', logline: 'logline', synopsis: 'synopsis', treatment: 'treatment',
              outline: 'outline', beat_sheet: 'beat_sheet', series_bible: 'series_bible',
              screenplay: 'screenplay', story_review: 'production_notes', continuity_review: 'production_notes',
              scene: 'scene', character: 'character_bible', dialogue: 'dialogue',
            };
            const structuredTitle = typeof job.result.structured['title'] === 'string'
              ? job.result.structured['title']
              : TASKS.find(item => item.value === task)?.label ?? 'מסמך יצירתי';
            const existingDocument = projectDocuments.find(item => item.document.kind === documentKind[task]);
            const documentUrl = existingDocument
              ? `/api/v1/projects/${encodeURIComponent(projectId)}/documents/${encodeURIComponent(existingDocument.document.id)}/versions`
              : `/api/v1/projects/${encodeURIComponent(projectId)}/documents`;
            const documentBody = existingDocument
              ? {
                  content: job.result.structured,
                  content_text: job.result.structured ? formatStructuredContent(job.result.structured) : job.result.content ?? job.result.text ?? '',
                  source: 'ai',
                }
              : {
                  kind: documentKind[task],
                  title: structuredTitle,
                  language: language === 'Hebrew' ? 'he' : 'en',
                  content: job.result.structured,
                  content_text: job.result.structured ? formatStructuredContent(job.result.structured) : job.result.content ?? job.result.text ?? '',
                  source: 'ai',
                };
            const saveResponse = await apiFetch(documentUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(documentBody),
            });
            if (!saveResponse.ok) throw new Error('היצירה הושלמה, אך שמירת המסמך בפרויקט נכשלה.');
            setStatus(existingDocument
              ? 'היצירה הושלמה ונשמרה כגרסה חדשה של המסמך.'
              : 'היצירה הושלמה ונשמרה בפרויקט כגרסה ראשונה.');
          } else {
            setStatus('היצירה הושלמה, אך הפלט לא כלל מסמך מובנה לשמירה.');
          }
          return;
        }
        if (job.status === 'failed') {
          const attemptsResponse = await apiFetch(`/api/v1/production-jobs/${encodeURIComponent(created.id)}/attempts`);
          const attemptsBody = attemptsResponse.ok
            ? await attemptsResponse.json() as { attempts: JobAttemptInfo[] }
            : { attempts: [] };
          const latestAttempt = attemptsBody.attempts?.[attemptsBody.attempts.length - 1];
          throw new Error(latestAttempt?.safe_error_message ?? latestAttempt?.error_code ?? 'היצירה נכשלה');
        }
        if (job.status === 'cancelled') throw new Error('המשימה בוטלה');
        setStatus(['claimed', 'processing', 'validating'].includes(job.status) ? 'ZOULA כותבת עכשיו...' : 'ממתין לתור...');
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

      <div style={{ background: '#111827', border: '1px solid #29364d', borderRadius: 14, padding: '1rem', marginBottom: '1rem' }}>
        <label style={{ display: 'block', color: '#cbd5e1', marginBottom: 8 }}>פרויקט פעיל — כל תוצר מובנה יישמר כאן</label>
        <select value={selectedProjectId} onChange={e => setSelectedProjectId(e.target.value)} style={{ ...inputStyle, marginBottom: 12 }}>
          <option value="">בחר פרויקט...</option>
          {projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}
        </select>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 180px auto', gap: 10 }}>
          <input value={newProjectTitle} onChange={e => setNewProjectTitle(e.target.value)} placeholder="שם פרויקט חדש" style={inputStyle} />
          <select value={newProjectKind} onChange={e => setNewProjectKind(e.target.value as ProjectKind)} style={inputStyle}>
            <option value="series">סדרה</option><option value="film">סרט</option><option value="short_film">סרט קצר</option>
            <option value="commercial">פרסומת</option><option value="music_video">קליפ</option><option value="youtube">YouTube</option>
            <option value="social_campaign">קמפיין חברתי</option><option value="motion_graphics">Motion Graphics</option>
          </select>
          <button onClick={() => void createProject()} disabled={projectBusy || !newProjectTitle.trim() || !workspaceId} style={{ border: 0, borderRadius: 9, padding: '0 14px', background: '#334155', color: '#f8fafc', cursor: 'pointer', fontWeight: 700 }}>צור פרויקט</button>
        </div>
        {!workspaceId && <p style={{ color: '#fca5a5', marginBottom: 0 }}>לא נמצאה סביבת עבודה פעילה בחשבון.</p>}
      </div>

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
