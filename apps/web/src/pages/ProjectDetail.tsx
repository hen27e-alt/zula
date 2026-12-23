import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';

interface Project {
  id: string; title: string; type: string; status: string; language: string;
  genre?: string; logline?: string; bible?: string; created_at: string;
}
interface Character {
  id: string; name: string; role: string; age?: number;
  description?: string; appearance?: string; voice_description?: string;
}
interface Scene {
  id: string; scene_number: number; title?: string; location?: string;
  time_of_day?: string; description?: string; status: string; episode_id?: string;
}
interface Script {
  id: string; version: number; status: string; content: string; notes?: string;
  scene_id?: string; created_at: string;
}
interface Episode {
  id: string; episode_number: number; season_number?: number; title?: string; status: string;
}
interface Shot {
  id: string; project_id: string; scene_id?: string; shot_number: number; slug: string;
  shot_type: string; camera_movement: string; lens_mm?: number; duration_seconds?: number;
  action: string; dialogue?: string; sound_notes?: string; vfx_notes?: string;
  generation_job_id?: string; frame_url?: string; status: string;
}

interface VoiceJob {
  id: string;
  status: 'pending' | 'running' | 'done' | 'failed';
  character_id?: string;
  text?: string;
  audio_url?: string;
  provider?: string;
}

type Tab = 'overview' | 'characters' | 'scenes' | 'scripts' | 'storyboard' | 'voice' | 'generate';

const inp: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', background: '#111827', color: '#f8fafc',
  border: '1px solid #334155', borderRadius: 9, padding: '0.65rem 0.85rem', fontSize: '0.9rem',
};
const btn = (primary = true): React.CSSProperties => ({
  background: primary ? '#2563eb' : 'transparent', color: primary ? '#fff' : '#94a3b8',
  border: primary ? 'none' : '1px solid #334155', borderRadius: 9,
  padding: '0.6rem 1.1rem', fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem',
});

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [voiceJobs, setVoiceJobs] = useState<VoiceJob[]>([]);
  const [voiceText, setVoiceText] = useState('');
  const [voiceCharId, setVoiceCharId] = useState('');
  const [voiceSubmitting, setVoiceSubmitting] = useState(false);
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);

  // Generate state
  const [genBrief, setGenBrief] = useState('');
  const [genTask, setGenTask] = useState('script');
  const [genSceneId, setGenSceneId] = useState('');
  const [genTone, setGenTone] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genStatus, setGenStatus] = useState('');
  const [genResult, setGenResult] = useState('');

  // Add character state
  const [charName, setCharName] = useState('');
  const [charRole, setCharRole] = useState('protagonist');
  const [charDesc, setCharDesc] = useState('');
  const [addingChar, setAddingChar] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [proj, chars, sc, scr, eps, sh] = await Promise.all([
        fetch(`/api/v1/projects/${id}`).then((r) => r.ok ? r.json() as Promise<Project> : null),
        fetch(`/api/v1/projects/${id}/characters`).then((r) => r.ok ? r.json() as Promise<Character[]> : []),
        fetch(`/api/v1/projects/${id}/scenes`).then((r) => r.ok ? r.json() as Promise<Scene[]> : []),
        fetch(`/api/v1/projects/${id}/scripts`).then((r) => r.ok ? r.json() as Promise<Script[]> : []),
        fetch(`/api/v1/projects/${id}/episodes`).then((r) => r.ok ? r.json() as Promise<Episode[]> : []),
        fetch(`/api/v1/projects/${id}/shots`).then((r) => r.ok ? r.json() as Promise<Shot[]> : []),
      ]);
      if (!proj) { navigate('/projects'); return; }
      setProject(proj);
      setCharacters(chars as Character[]);
      setScenes(sc as Scene[]);
      setScripts(scr as Script[]);
      setEpisodes(eps as Episode[]);
      setShots(sh as Shot[]);
    } finally { setLoading(false); }
  }, [id, navigate]);

  useEffect(() => { void load(); }, [load]);

  async function addCharacter() {
    if (!charName.trim() || !id) return;
    const res = await fetch(`/api/v1/projects/${id}/characters`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: charName.trim(), role: charRole, description: charDesc.trim() || undefined }),
    });
    if (res.ok) {
      const newChar = await res.json() as Character;
      setCharacters((prev) => [...prev, newChar]);
      setCharName(''); setCharDesc(''); setAddingChar(false);
    }
  }

  async function deleteCharacter(charId: string) {
    await fetch(`/api/v1/characters/${charId}`, { method: 'DELETE' });
    setCharacters((prev) => prev.filter((c) => c.id !== charId));
  }

  async function approveScript(scriptId: string) {
    const res = await fetch(`/api/v1/scripts/${scriptId}/approve`, { method: 'POST' });
    if (res.ok) setScripts((prev) => prev.map((s) => s.id === scriptId ? { ...s, status: 'approved' } : s));
  }

  async function generateScript() {
    if (!genBrief.trim() || !id) return;
    setGenerating(true); setGenResult(''); setGenStatus('שולח לתור...');
    try {
      const res = await fetch(`/api/v1/projects/${id}/generate-script`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: genTask, brief: genBrief.trim(),
          ...(genSceneId ? { scene_id: genSceneId } : {}),
          ...(genTone ? { tone: genTone } : {}),
        }),
      });
      if (!res.ok) { setGenStatus('שגיאה ביצירת משימה'); return; }
      const { job_id } = await res.json() as { job_id: string };
      setGenStatus('ZOULA עובדת...');
      for (let i = 0; i < 300; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const check = await fetch(`/api/v1/jobs/${encodeURIComponent(job_id)}`);
        if (!check.ok) continue;
        const job = await check.json() as { status: string; output?: { content?: string; text?: string; provider?: string; model?: string } };
        if (job.status === 'done') {
          const text = job.output?.content ?? job.output?.text ?? '';
          setGenResult(text);
          setGenStatus(`הושלם · ${[job.output?.provider, job.output?.model].filter(Boolean).join(' ')}`);
          await load(); // refresh scripts list
          return;
        }
        if (job.status === 'failed') { setGenStatus('היצירה נכשלה'); return; }
      }
      setGenStatus('פג זמן — בדוק במשימות');
    } finally { setGenerating(false); }
  }

  if (loading) return <p style={{ color: '#64748b', direction: 'rtl' }}>טוען...</p>;
  if (!project) return null;

  const TABS: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'סקירה' },
    { key: 'characters', label: `דמויות (${characters.length})` },
    { key: 'scenes', label: `סצנות (${scenes.length})` },
    { key: 'storyboard', label: `פריימים (${shots.length})` },
    { key: 'scripts', label: `תסריטים (${scripts.length})` },
    { key: 'voice', label: 'קול 🎙' },
    { key: 'generate', label: '✦ צור תסריט' },
  ];

  return (
    <section style={{ direction: 'rtl', color: '#e5e7eb', maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.2rem' }}>
        <button onClick={() => navigate('/projects')} style={{ ...btn(false), padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>← חזרה</button>
        <div>
          <div style={{ color: '#38bdf8', fontSize: '0.75rem', letterSpacing: '0.12em', fontWeight: 700 }}>PROJECT DETAIL</div>
          <h1 style={{ margin: 0, fontSize: '1.6rem', color: '#f8fafc' }}>{project.title}</h1>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{
            background: tab === t.key ? '#2563eb' : '#172033',
            color: tab === t.key ? '#fff' : '#94a3b8',
            border: `1px solid ${tab === t.key ? '#2563eb' : '#29364d'}`,
            borderRadius: 9, padding: '0.5rem 1rem', cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem',
          }}>{t.label}</button>
        ))}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 14, padding: '1.4rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16, marginBottom: 16 }}>
            {[
              ['סוג', project.type], ['שפה', project.language], ['ז׳אנר', project.genre ?? '—'],
              ['דמויות', characters.length], ['סצנות', scenes.length], ['תסריטים', scripts.length],
            ].map(([k, v]) => (
              <div key={String(k)} style={{ background: '#111827', borderRadius: 10, padding: '0.9rem' }}>
                <div style={{ color: '#64748b', fontSize: '0.75rem', marginBottom: 4 }}>{k}</div>
                <div style={{ color: '#f1f5f9', fontWeight: 600 }}>{v}</div>
              </div>
            ))}
          </div>
          {project.logline && <p style={{ color: '#cbd5e1', lineHeight: 1.7, margin: 0 }}><strong style={{ color: '#94a3b8' }}>Logline:</strong> {project.logline}</p>}
          {episodes.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <h3 style={{ color: '#94a3b8', fontSize: '0.85rem', marginBottom: 8 }}>פרקים ({episodes.length})</h3>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {episodes.map((ep) => (
                  <div key={ep.id} style={{ background: '#1e293b', borderRadius: 8, padding: '0.5rem 0.9rem', fontSize: '0.85rem', color: '#cbd5e1' }}>
                    פרק {ep.episode_number}{ep.title ? ` — ${ep.title}` : ''}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Characters Tab */}
      {tab === 'characters' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12, marginBottom: 14 }}>
            {characters.map((c) => (
              <div key={c.id} style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 12, padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <strong style={{ color: '#f1f5f9' }}>{c.name}</strong>
                  <button onClick={() => void deleteCharacter(c.id)} style={{ background: 'none', border: 'none', color: '#475569', cursor: 'pointer' }}>×</button>
                </div>
                <span style={{ background: '#1e293b', borderRadius: 6, padding: '2px 8px', fontSize: '0.75rem', color: '#94a3b8' }}>{c.role}</span>
                {c.description && <p style={{ color: '#94a3b8', fontSize: '0.85rem', margin: '8px 0 0', lineHeight: 1.5 }}>{c.description}</p>}
              </div>
            ))}
          </div>
          {addingChar ? (
            <div style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 12, padding: '1.1rem' }}>
              <h3 style={{ marginTop: 0, color: '#f8fafc' }}>הוסף דמות</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <input value={charName} onChange={(e) => setCharName(e.target.value)} placeholder="שם הדמות *" style={inp} />
                <select value={charRole} onChange={(e) => setCharRole(e.target.value)} style={inp}>
                  {['protagonist', 'antagonist', 'supporting', 'minor'].map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <textarea value={charDesc} onChange={(e) => setCharDesc(e.target.value)} rows={2} placeholder="תיאור הדמות..." style={{ ...inp, resize: 'vertical', marginBottom: 10 }} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => void addCharacter()} disabled={!charName.trim()} style={btn()}>הוסף</button>
                <button onClick={() => setAddingChar(false)} style={btn(false)}>ביטול</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setAddingChar(true)} style={btn()}>+ הוסף דמות</button>
          )}
        </div>
      )}

      {/* Scenes Tab */}
      {tab === 'scenes' && (
        <div>
          {scenes.length === 0 ? (
            <p style={{ color: '#64748b' }}>אין סצנות עדיין. ניתן ליצור מדף ״צור תסריט״.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {scenes.map((s) => (
                <div key={s.id} style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 12, padding: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: '#f1f5f9' }}>סצנה {s.scene_number}{s.title ? ` — ${s.title}` : ''}</strong>
                    <span style={{ background: '#1e293b', borderRadius: 6, padding: '2px 8px', fontSize: '0.75rem', color: '#94a3b8' }}>{s.status}</span>
                  </div>
                  {s.location && <p style={{ color: '#94a3b8', margin: '6px 0 0', fontSize: '0.85rem' }}>{s.location} · {s.time_of_day}</p>}
                  {s.description && <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: '0.82rem', lineHeight: 1.5 }}>{s.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Scripts Tab */}
      {tab === 'scripts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {scripts.length === 0 ? (
            <p style={{ color: '#64748b' }}>אין תסריטים עדיין. לחץ על ״צור תסריט״ כדי ליצור את הראשון.</p>
          ) : scripts.map((s) => (
            <div key={s.id} style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 12, padding: '1.1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ color: '#94a3b8', fontSize: '0.82rem' }}>גרסה {s.version} · {new Date(s.created_at).toLocaleDateString('he-IL')}</span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ background: s.status === 'approved' ? '#16a34a33' : '#1e293b', color: s.status === 'approved' ? '#86efac' : '#94a3b8', borderRadius: 6, padding: '2px 10px', fontSize: '0.75rem' }}>{s.status}</span>
                  {s.status !== 'approved' && (
                    <button onClick={() => void approveScript(s.id)} style={{ ...btn(), padding: '0.3rem 0.7rem', fontSize: '0.78rem' }}>אשר</button>
                  )}
                  <a href={`/api/v1/scripts/${s.id}/export`} download={`script-v${s.version}.txt`}
                    style={{ ...btn(false), padding: '0.3rem 0.7rem', fontSize: '0.78rem', textDecoration: 'none' }}>↓ ייצוא</a>
                </div>
              </div>
              {s.notes && <p style={{ color: '#475569', fontSize: '0.78rem', margin: '0 0 8px' }}>{s.notes}</p>}
              <pre style={{ whiteSpace: 'pre-wrap', margin: 0, color: '#e2e8f0', lineHeight: 1.8, fontSize: '0.9rem', fontFamily: 'inherit', maxHeight: 300, overflow: 'auto' }}>{s.content}</pre>
            </div>
          ))}
        </div>
      )}

      {/* Storyboard Tab */}
      {tab === 'storyboard' && (
        <div>
          {shots.length === 0 ? (
            <div style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 14, padding: '2rem', textAlign: 'center' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🎬</div>
              <p style={{ color: '#94a3b8', marginBottom: 12 }}>אין פריימים עדיין. הוסף shots כדי לתכנן את הסטוריבורד.</p>
              <a
                href={`/api/v1/projects/${id}/shots/export/otio`}
                download={`${project.title}_timeline.otio`}
                style={{ ...btn(false), padding: '0.5rem 1rem', fontSize: '0.85rem', textDecoration: 'none', display: 'inline-block' }}
              >↓ ייצוא Timeline (OTIO)</a>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>{shots.length} shots · {shots.reduce((a, s) => a + (s.duration_seconds ?? 3), 0).toFixed(1)}s total</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Link to={`/projects/${id}/timeline`} style={{ ...btn(true), padding: '0.4rem 0.8rem', fontSize: '0.8rem', textDecoration: 'none', display: 'inline-block' }}>✂ Timeline Editor</Link>
                  <a
                    href={`/api/v1/projects/${id}/shots/export/otio`}
                    download={`${project.title}_timeline.otio`}
                    style={{ ...btn(false), padding: '0.4rem 0.8rem', fontSize: '0.8rem', textDecoration: 'none' }}
                  >↓ OTIO</a>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
                {shots.map((s) => (
                  <div key={s.id} style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 12, overflow: 'hidden' }}>
                    {s.frame_url && (
                      <div style={{ aspectRatio: '16/9', background: '#0f1724', overflow: 'hidden' }}>
                        <img src={s.frame_url} alt={`Shot ${s.slug}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                    )}
                    {!s.frame_url && (
                      <div style={{ aspectRatio: '16/9', background: '#0f1724', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#334155', fontSize: '2rem' }}>
                        {s.generation_job_id ? '⏳' : '📷'}
                      </div>
                    )}
                    <div style={{ padding: '0.9rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <strong style={{ color: '#f1f5f9', fontSize: '0.9rem' }}>Shot {s.slug || s.shot_number}</strong>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <span style={{ background: '#1e293b', borderRadius: 5, padding: '1px 7px', fontSize: '0.72rem', color: '#64748b' }}>{s.shot_type.replace('_', ' ')}</span>
                          <span style={{ background: '#1e293b', borderRadius: 5, padding: '1px 7px', fontSize: '0.72rem', color: '#64748b' }}>{s.camera_movement}</span>
                        </div>
                      </div>
                      <p style={{ color: '#94a3b8', fontSize: '0.82rem', margin: 0, lineHeight: 1.5 }}>{s.action}</p>
                      {s.dialogue && <p style={{ color: '#64748b', fontSize: '0.78rem', margin: '5px 0 0', fontStyle: 'italic' }}>"{s.dialogue}"</p>}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                        {s.duration_seconds && <span style={{ color: '#475569', fontSize: '0.75rem' }}>{s.duration_seconds}s</span>}
                        {s.lens_mm && <span style={{ color: '#475569', fontSize: '0.75rem' }}>{s.lens_mm}mm</span>}
                        {!s.frame_url && !s.generation_job_id && (
                          <button
                            onClick={async () => {
                              const res = await fetch(`/api/v1/shots/${s.id}/generate-frame`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
                              if (res.ok) { setShots((prev) => prev.map((sh) => sh.id === s.id ? { ...sh, generation_job_id: 'pending' } : sh)); }
                            }}
                            style={{ ...btn(), padding: '0.3rem 0.7rem', fontSize: '0.75rem' }}
                          >✦ צור פריים</button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Voice Tab */}
      {tab === 'voice' && (
        <div>
          <div className="card" style={{ marginBottom: '1rem' }}>
            <div style={{ marginBottom: '1rem', fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>יצירת קריינות</div>
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>דמות (אופציונלי)</label>
                <select value={voiceCharId} onChange={e => setVoiceCharId(e.target.value)}>
                  <option value="">— ללא דמות —</option>
                  {characters.map(c => <option key={c.id} value={c.id}>{c.name} ({c.role})</option>)}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>טקסט לקריינות</label>
                <textarea
                  value={voiceText}
                  onChange={e => setVoiceText(e.target.value)}
                  rows={4}
                  placeholder="הכנס טקסט לקריינות..."
                />
              </div>
              <button
                disabled={!voiceText.trim() || voiceSubmitting}
                onClick={async () => {
                  if (!voiceText.trim() || !id) return;
                  setVoiceSubmitting(true);
                  try {
                    const res = await fetch('/api/v1/jobs', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        engine: 'voice',
                        input: {
                          task: 'tts',
                          params: { text: voiceText, language: project?.language ?? 'he' },
                          context: { project_id: id, character_id: voiceCharId || undefined },
                        },
                      }),
                    });
                    if (res.ok) {
                      const job = await res.json() as VoiceJob;
                      setVoiceJobs(prev => [job, ...prev]);
                      setVoiceText('');
                    }
                  } finally { setVoiceSubmitting(false); }
                }}
                style={{ background: voiceSubmitting || !voiceText.trim() ? 'var(--surface2)' : 'var(--accent)', color: voiceSubmitting || !voiceText.trim() ? 'var(--text-muted)' : '#0d0a00', border: 'none', borderRadius: 8, padding: '0.6rem 1.2rem', fontWeight: 700, cursor: voiceSubmitting ? 'not-allowed' : 'pointer', fontSize: '0.875rem', alignSelf: 'flex-start' }}
              >
                {voiceSubmitting ? 'שולח...' : '🎙 צור קריינות'}
              </button>
            </div>
          </div>

          {voiceJobs.length > 0 && (
            <div className="card">
              <div style={{ fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', marginBottom: '0.75rem' }}>משימות קריינות</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {voiceJobs.map(job => (
                  <div key={job.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem', background: 'var(--surface2)', borderRadius: 8 }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>{job.id.slice(0, 8)}</div>
                      {job.audio_url && (
                        <audio controls src={job.audio_url} style={{ marginTop: 4, height: 32 }} />
                      )}
                    </div>
                    <span className={`badge ${job.status === 'done' ? 'badge-green' : job.status === 'failed' ? 'badge-red' : job.status === 'running' ? 'badge-yellow' : 'badge-muted'}`}>
                      {job.status === 'done' ? 'הושלם' : job.status === 'failed' ? 'נכשל' : job.status === 'running' ? 'פועל' : 'ממתין'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {voiceJobs.length === 0 && (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-dim)', background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: '2rem', marginBottom: 8 }}>🎙</div>
              <p style={{ fontSize: '0.875rem' }}>אין עדיין משימות קריינות. הזן טקסט למעלה ולחץ על "צור קריינות".</p>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: 6 }}>דורש ElevenLabs API key ב-.env</p>
            </div>
          )}
        </div>
      )}

      {/* Generate Tab */}
      {tab === 'generate' && (
        <div style={{ background: '#172033', border: '1px solid #29364d', borderRadius: 14, padding: '1.4rem' }}>
          <h2 style={{ marginTop: 0, color: '#f8fafc' }}>צור תסריט עם ZOULA AI</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 6, color: '#cbd5e1', fontSize: '0.85rem' }}>סוג המשימה</label>
              <select value={genTask} onChange={(e) => setGenTask(e.target.value)} style={inp}>
                <option value="script">תסריט סצנה</option>
                <option value="story">סיפור / פרק</option>
                <option value="dialogue">דיאלוג</option>
                <option value="character">פיתוח דמות</option>
                <option value="scene">תיאור סצנה</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 6, color: '#cbd5e1', fontSize: '0.85rem' }}>סצנה (אופציונלי)</label>
              <select value={genSceneId} onChange={(e) => setGenSceneId(e.target.value)} style={inp}>
                <option value="">— כללי —</option>
                {scenes.map((s) => <option key={s.id} value={s.id}>סצנה {s.scene_number}{s.title ? ` - ${s.title}` : ''}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 6, color: '#cbd5e1', fontSize: '0.85rem' }}>טון</label>
              <input value={genTone} onChange={(e) => setGenTone(e.target.value)} placeholder="ריאליסטי, אפל, קומי..." style={inp} />
            </div>
          </div>
          <label style={{ display: 'block', marginBottom: 6, color: '#cbd5e1', fontSize: '0.85rem' }}>בריף *</label>
          <textarea
            value={genBrief} onChange={(e) => setGenBrief(e.target.value)} rows={5}
            placeholder={`תאר מה אתה רוצה. ההקשר של הפרויקט (${project.title}${project.genre ? `, ${project.genre}` : ''}) יועבר אוטומטית ל-AI.`}
            style={{ ...inp, resize: 'vertical', lineHeight: 1.7, marginBottom: 14 }}
          />
          <button
            onClick={() => void generateScript()} disabled={generating || genBrief.trim().length < 3}
            style={{ ...btn(), background: generating ? '#475569' : '#2563eb', marginBottom: 10 }}
          >{generating ? 'ZOULA עובדת...' : 'צור עכשיו'}</button>
          {genStatus && <p style={{ color: genResult ? '#86efac' : '#93c5fd', margin: '0 0 12px' }}>{genStatus}</p>}
          {genResult && (
            <pre style={{ whiteSpace: 'pre-wrap', background: '#111827', borderRadius: 10, padding: '1rem', color: '#e2e8f0', lineHeight: 1.8, fontSize: '0.9rem', fontFamily: 'inherit', maxHeight: 400, overflow: 'auto', margin: 0 }}>{genResult}</pre>
          )}
        </div>
      )}
    </section>
  );
}
