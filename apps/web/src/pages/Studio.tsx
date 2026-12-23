import { useState, useEffect, useRef } from 'react';

const API = '';

// ---- ComfyUI types ----
interface ProduceJob {
  job_id: string;
  status: 'pending' | 'running' | 'done' | 'error';
  progress: number;
  outputs: string[];
  prompt?: string;
  workflow?: string;
  workflow_used?: string;
  created_at?: string;
}
interface ComfyHealth { online: boolean; gpu?: string; vram_free?: number; }

type CampaignStatus = 'brief' | 'concept' | 'pre_production' | 'production' | 'post_production' | 'review' | 'approved' | 'delivered' | 'archived';
type StudioRole = 'account_manager' | 'creative_director' | 'art_director' | 'copywriter' | 'director' | 'producer' | 'dop' | 'editor' | 'motion_designer' | 'sound_designer' | 'production_coordinator' | 'talent' | 'client';

interface Campaign { id: string; title: string; client: string; brand?: string; status: CampaignStatus; deadline?: string; created_at: string; }
interface Member { id: string; name: string; role: StudioRole; email?: string; created_at: string; }

const STATUS_LABEL: Record<CampaignStatus, string> = {
  brief: 'בריף', concept: 'קונספט', pre_production: 'טרום-הפקה',
  production: 'הפקה', post_production: 'פוסט', review: 'אישור',
  approved: 'מאושר', delivered: 'נמסר', archived: 'ארכיון',
};

const STATUS_COLOR: Record<CampaignStatus, string> = {
  brief: '#6b7280', concept: '#8b5cf6', pre_production: '#f59e0b',
  production: '#3b82f6', post_production: '#06b6d4', review: '#f97316',
  approved: '#22c55e', delivered: '#10b981', archived: '#374151',
};

const ROLE_LABEL: Record<StudioRole, string> = {
  account_manager: 'מנהל לקוח', creative_director: 'מנהל קריאייטיב',
  art_director: 'מנהל אמנותי', copywriter: 'קופירייטר',
  director: 'במאי', producer: 'מפיק', dop: 'צלם',
  editor: 'עורך', motion_designer: 'מוגן', sound_designer: 'קול',
  production_coordinator: 'רכז הפקה', talent: 'שחקן', client: 'לקוח',
};

const ROLE_ICON: Record<StudioRole, string> = {
  account_manager: '🤝', creative_director: '🎨', art_director: '🖼',
  copywriter: '✍️', director: '🎬', producer: '📋', dop: '📷',
  editor: '✂️', motion_designer: '🎞', sound_designer: '🎵',
  production_coordinator: '📌', talent: '⭐', client: '💼',
};

export default function Studio() {
  const [tab, setTab] = useState<'campaigns' | 'team' | 'produce'>('produce');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [showNewMember, setShowNewMember] = useState(false);
  const [newCampaign, setNewCampaign] = useState({ title: '', client: '', brand: '', deadline: '' });
  const [newMember, setNewMember] = useState({ name: '', role: 'producer' as StudioRole, email: '' });
  const [saving, setSaving] = useState(false);

  // ComfyUI produce state
  const [comfyHealth, setComfyHealth] = useState<ComfyHealth | null>(null);
  const [workflows, setWorkflows] = useState<string[]>([]);
  const [producePrompt, setProducePrompt] = useState('');
  const [produceWorkflow, setProduceWorkflow] = useState('');
  const [produceNeg, setProduceNeg] = useState('');
  const [producing, setProducing] = useState(false);
  const [activeJob, setActiveJob] = useState<ProduceJob | null>(null);
  const [recentJobs, setRecentJobs] = useState<ProduceJob[]>([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  async function loadAll() {
    setLoading(true);
    try {
      const [cr, mr] = await Promise.all([
        fetch(`${API}/api/v1/studio/campaigns`, { headers }).then(r => r.json()),
        fetch(`${API}/api/v1/studio/members`, { headers }).then(r => r.json()),
      ]);
      setCampaigns((cr as { campaigns: Campaign[] }).campaigns ?? []);
      setMembers((mr as { members: Member[] }).members ?? []);
    } catch { /* silent */ }
    setLoading(false);
  }

  useEffect(() => { void loadAll(); }, []);

  // Load ComfyUI health + workflows
  useEffect(() => {
    void fetch(`${API}/api/v1/comfyui/health`).then(r => r.json()).then(d => setComfyHealth(d as ComfyHealth)).catch(() => null);
    void fetch(`${API}/api/v1/comfyui/workflows`).then(r => r.json()).then((d: { workflows: string[] }) => setWorkflows(d.workflows)).catch(() => null);
    void fetch(`${API}/api/v1/produce`).then(r => r.json()).then((d: { jobs: ProduceJob[] }) => setRecentJobs(d.jobs ?? [])).catch(() => null);
  }, []);

  // Poll active job
  useEffect(() => {
    if (!activeJob || activeJob.status === 'done' || activeJob.status === 'error') {
      if (pollRef.current) clearInterval(pollRef.current);
      return;
    }
    pollRef.current = setInterval(() => {
      void fetch(`${API}/api/v1/produce/${activeJob.job_id}`).then(r => r.json()).then(d => {
        setActiveJob(d as ProduceJob);
        if ((d as ProduceJob).status === 'done' || (d as ProduceJob).status === 'error') {
          if (pollRef.current) clearInterval(pollRef.current);
          void fetch(`${API}/api/v1/produce`).then(r => r.json()).then((r: { jobs: ProduceJob[] }) => setRecentJobs(r.jobs ?? []));
        }
      });
    }, 2000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [activeJob?.job_id, activeJob?.status]);

  async function submitProduce() {
    if (!producePrompt.trim()) return;
    setProducing(true);
    try {
      const res = await fetch(`${API}/api/v1/produce`, {
        method: 'POST', headers,
        body: JSON.stringify({ prompt: producePrompt, workflow: produceWorkflow || undefined, negative_prompt: produceNeg || undefined }),
      });
      if (!res.ok) { const e = await res.json() as { message?: string }; alert(e.message ?? 'שגיאה'); return; }
      const job = await res.json() as { job_id: string; workflow_used: string };
      setActiveJob({ job_id: job.job_id, status: 'pending', progress: 5, outputs: [], workflow_used: job.workflow_used, prompt: producePrompt });
    } finally {
      setProducing(false);
    }
  }

  async function createCampaign() {
    if (!newCampaign.title || !newCampaign.client) return;
    setSaving(true);
    await fetch(`${API}/api/v1/studio/campaigns`, {
      method: 'POST', headers,
      body: JSON.stringify(newCampaign),
    });
    setSaving(false);
    setShowNewCampaign(false);
    setNewCampaign({ title: '', client: '', brand: '', deadline: '' });
    void loadAll();
  }

  async function createMember() {
    if (!newMember.name) return;
    setSaving(true);
    await fetch(`${API}/api/v1/studio/members`, {
      method: 'POST', headers,
      body: JSON.stringify(newMember),
    });
    setSaving(false);
    setShowNewMember(false);
    setNewMember({ name: '', role: 'producer', email: '' });
    void loadAll();
  }

  async function deleteCampaign(id: string) {
    if (!confirm('למחוק קמפיין?')) return;
    await fetch(`${API}/api/v1/studio/campaigns/${id}`, { method: 'DELETE', headers });
    void loadAll();
  }

  async function deleteMember(id: string) {
    if (!confirm('להסיר חבר צוות?')) return;
    await fetch(`${API}/api/v1/studio/members/${id}`, { method: 'DELETE', headers });
    void loadAll();
  }

  return (
    <div style={{ direction: 'rtl', fontFamily: 'system-ui, sans-serif', color: '#e5e7eb', minHeight: '100vh', background: '#0f172a' }}>
      {/* Header */}
      <div style={{ background: '#1e293b', borderBottom: '1px solid #334155', padding: '1.25rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: '#f1f5f9' }}>ZULA Studio</h1>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.85rem', color: '#94a3b8' }}>משרד פרסום — ניהול קמפיינים וצוות</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {(['produce', 'campaigns', 'team'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '0.5rem 1.25rem', borderRadius: '0.5rem', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.875rem',
              background: tab === t ? (t === 'produce' ? '#7c3aed' : '#6366f1') : '#1e293b',
              color: tab === t ? '#fff' : '#94a3b8',
              transition: 'all 0.15s',
            }}>
              {t === 'produce' ? '🎬 הפקה' : t === 'campaigns' ? '📁 קמפיינים' : '👥 צוות'}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: '1.5rem 2rem' }}>
        {/* Produce Tab — ComfyUI */}
        {tab === 'produce' && (
          <div style={{ maxWidth: '900px' }}>
            {/* ComfyUI Status */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', background: '#1e293b', borderRadius: '0.75rem', padding: '1rem 1.25rem', border: '1px solid #334155' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: comfyHealth?.online ? '#22c55e' : '#ef4444', display: 'inline-block', flexShrink: 0 }} />
              <span style={{ color: comfyHealth?.online ? '#86efac' : '#fca5a5', fontWeight: 600, fontSize: '0.9rem' }}>
                ComfyUI {comfyHealth?.online ? 'Online' : 'Offline'}
              </span>
              {comfyHealth?.gpu && <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>· {comfyHealth.gpu}</span>}
              {comfyHealth?.vram_free !== undefined && (
                <span style={{ color: '#64748b', fontSize: '0.8rem' }}>
                  · VRAM פנוי: {Math.round(comfyHealth.vram_free / 1024 / 1024)}MB
                </span>
              )}
              {!comfyHealth?.online && (
                <span style={{ marginRight: 'auto', color: '#fbbf24', fontSize: '0.8rem' }}>
                  הפעל ComfyUI ב-localhost:8188 להפקה
                </span>
              )}
            </div>

            {/* Prompt form */}
            <div style={{ background: '#1e293b', borderRadius: '0.75rem', padding: '1.5rem', border: '1px solid #334155', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: '0 0 1.25rem', color: '#f1f5f9', fontSize: '1rem', fontWeight: 700 }}>🎨 צור תמונה / וידאו</h3>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem' }}>תיאור יצירתי</label>
                <textarea
                  value={producePrompt}
                  onChange={e => setProducePrompt(e.target.value)}
                  placeholder="תאר מה אתה רוצה ליצור... למשל: דיוקן קולנועי בסגנון נוסטלגיה שנות ה-80"
                  rows={3}
                  style={{ width: '100%', background: '#0f172a', border: '1px solid #475569', borderRadius: '0.5rem', padding: '0.75rem 1rem', color: '#e5e7eb', fontSize: '0.9rem', resize: 'vertical', boxSizing: 'border-box', direction: 'rtl', outline: 'none', transition: 'border-color 0.15s' }}
                  onFocus={e => { e.target.style.borderColor = '#7c3aed'; }}
                  onBlur={e => { e.target.style.borderColor = '#475569'; }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem' }}>Workflow</label>
                  <select
                    value={produceWorkflow}
                    onChange={e => setProduceWorkflow(e.target.value)}
                    style={{ width: '100%', background: '#0f172a', border: '1px solid #475569', borderRadius: '0.5rem', padding: '0.6rem 0.75rem', color: '#e5e7eb', fontSize: '0.875rem', boxSizing: 'border-box' }}
                  >
                    <option value=''>אוטומטי (לפי הטקסט)</option>
                    {workflows.map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem' }}>Negative prompt</label>
                  <input
                    value={produceNeg}
                    onChange={e => setProduceNeg(e.target.value)}
                    placeholder="blurry, lowres, deformed..."
                    style={{ width: '100%', background: '#0f172a', border: '1px solid #475569', borderRadius: '0.5rem', padding: '0.6rem 0.75rem', color: '#e5e7eb', fontSize: '0.875rem', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <button
                onClick={() => void submitProduce()}
                disabled={producing || !producePrompt.trim() || !comfyHealth?.online}
                style={{
                  background: comfyHealth?.online ? 'linear-gradient(135deg, #7c3aed, #ec4899)' : '#374151',
                  color: '#fff', border: 'none', borderRadius: '0.5rem', padding: '0.75rem 2rem',
                  cursor: producing || !comfyHealth?.online ? 'not-allowed' : 'pointer',
                  fontWeight: 700, fontSize: '0.95rem', transition: 'opacity 0.15s',
                  opacity: producing ? 0.7 : 1,
                }}
              >
                {producing ? '⏳ שולח לComfyUI...' : '🚀 צור עכשיו'}
              </button>
            </div>

            {/* Active Job */}
            {activeJob && (
              <div style={{ background: '#1e293b', borderRadius: '0.75rem', padding: '1.25rem', border: `1px solid ${activeJob.status === 'done' ? '#22c55e44' : activeJob.status === 'error' ? '#ef444444' : '#7c3aed44'}`, marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                  <span style={{ fontSize: '1.1rem' }}>
                    {activeJob.status === 'done' ? '✅' : activeJob.status === 'error' ? '❌' : '⏳'}
                  </span>
                  <div>
                    <div style={{ color: '#f1f5f9', fontWeight: 600, fontSize: '0.9rem' }}>{activeJob.prompt?.slice(0, 60)}</div>
                    <div style={{ color: '#94a3b8', fontSize: '0.8rem' }}>{activeJob.workflow_used} · {activeJob.status}</div>
                  </div>
                  <div style={{ marginRight: 'auto', color: '#94a3b8', fontSize: '0.85rem', fontWeight: 600 }}>
                    {activeJob.progress}%
                  </div>
                </div>

                {/* Progress bar */}
                {activeJob.status !== 'done' && activeJob.status !== 'error' && (
                  <div style={{ background: '#0f172a', borderRadius: '9999px', height: '6px', overflow: 'hidden', marginBottom: '1rem' }}>
                    <div style={{ background: 'linear-gradient(90deg, #7c3aed, #ec4899)', height: '100%', width: `${activeJob.progress}%`, transition: 'width 0.5s ease', borderRadius: '9999px' }} />
                  </div>
                )}

                {/* Outputs */}
                {activeJob.outputs.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.75rem' }}>
                    {activeJob.outputs.map((url, i) => (
                      <a key={i} href={url} target='_blank' rel='noreferrer' style={{ display: 'block', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid #334155' }}>
                        <img src={url} alt={`output ${i + 1}`} style={{ width: '100%', height: 'auto', display: 'block' }} />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Recent jobs */}
            {recentJobs.length > 0 && (
              <>
                <h3 style={{ margin: '0 0 0.75rem', color: '#94a3b8', fontSize: '0.9rem', fontWeight: 600 }}>הפקות אחרונות</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '0.75rem' }}>
                  {recentJobs.map(j => (
                    <div key={j.job_id} style={{ background: '#1e293b', borderRadius: '0.75rem', padding: '1rem', border: '1px solid #334155', cursor: 'pointer' }} onClick={() => setActiveJob(j)}>
                      {j.outputs[0] && <img src={j.outputs[0]} alt='' style={{ width: '100%', borderRadius: '0.375rem', marginBottom: '0.5rem', display: 'block' }} />}
                      <div style={{ color: '#cbd5e1', fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.prompt}</div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.4rem' }}>
                        <span style={{ color: '#64748b', fontSize: '0.75rem' }}>{j.workflow}</span>
                        <span style={{ color: j.status === 'done' ? '#22c55e' : j.status === 'error' ? '#ef4444' : '#f59e0b', fontSize: '0.75rem', fontWeight: 600 }}>{j.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Campaigns Tab */}
        {tab === 'campaigns' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#cbd5e1' }}>
                {loading ? '...' : `${campaigns.length} קמפיינים`}
              </h2>
              <button onClick={() => setShowNewCampaign(true)} style={{
                background: '#6366f1', color: '#fff', border: 'none', borderRadius: '0.5rem',
                padding: '0.5rem 1rem', cursor: 'pointer', fontWeight: 600, fontSize: '0.875rem',
              }}>+ קמפיין חדש</button>
            </div>

            {showNewCampaign && (
              <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '0.75rem', padding: '1.25rem', marginBottom: '1.25rem' }}>
                <h3 style={{ margin: '0 0 1rem', fontSize: '0.95rem', color: '#f1f5f9' }}>קמפיין חדש</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  {([ ['title','שם הקמפיין'], ['client','לקוח'], ['brand','מותג'], ['deadline','דדליין'] ] as [keyof typeof newCampaign, string][]).map(([key, label]) => (
                    <div key={key}>
                      <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.25rem' }}>{label}</label>
                      <input
                        type={key === 'deadline' ? 'date' : 'text'}
                        value={newCampaign[key]}
                        onChange={e => setNewCampaign(p => ({ ...p, [key]: e.target.value }))}
                        style={{ width: '100%', background: '#0f172a', border: '1px solid #475569', borderRadius: '0.375rem', padding: '0.5rem 0.75rem', color: '#e5e7eb', fontSize: '0.875rem', boxSizing: 'border-box' }}
                      />
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', justifyContent: 'flex-end' }}>
                  <button onClick={() => setShowNewCampaign(false)} style={{ background: '#334155', color: '#94a3b8', border: 'none', borderRadius: '0.375rem', padding: '0.5rem 1rem', cursor: 'pointer' }}>ביטול</button>
                  <button onClick={createCampaign} disabled={saving || !newCampaign.title || !newCampaign.client} style={{ background: '#6366f1', color: '#fff', border: 'none', borderRadius: '0.375rem', padding: '0.5rem 1rem', cursor: 'pointer', fontWeight: 600 }}>{saving ? '...' : 'צור'}</button>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
              {campaigns.map(c => (
                <div key={c.id} style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '0.75rem', padding: '1.25rem', position: 'relative' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#f1f5f9' }}>{c.title}</h3>
                    <button onClick={() => deleteCampaign(c.id)} style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '1rem', padding: '0.1rem 0.3rem' }}>✕</button>
                  </div>
                  <p style={{ margin: '0 0 0.75rem', color: '#94a3b8', fontSize: '0.875rem' }}>{c.client}{c.brand ? ` · ${c.brand}` : ''}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ background: STATUS_COLOR[c.status] + '22', color: STATUS_COLOR[c.status], borderRadius: '9999px', padding: '0.2rem 0.75rem', fontSize: '0.75rem', fontWeight: 600 }}>
                      {STATUS_LABEL[c.status]}
                    </span>
                    {c.deadline && <span style={{ color: '#64748b', fontSize: '0.75rem' }}>📅 {c.deadline}</span>}
                  </div>
                </div>
              ))}
              {!loading && campaigns.length === 0 && (
                <div style={{ gridColumn: '1/-1', textAlign: 'center', color: '#475569', padding: '3rem', fontSize: '0.95rem' }}>
                  אין קמפיינים עדיין. לחץ "+ קמפיין חדש" להתחלה.
                </div>
              )}
            </div>
          </>
        )}

        {/* Team Tab */}
        {tab === 'team' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#cbd5e1' }}>
                {loading ? '...' : `${members.length} חברי צוות`}
              </h2>
              <button onClick={() => setShowNewMember(true)} style={{
                background: '#6366f1', color: '#fff', border: 'none', borderRadius: '0.5rem',
                padding: '0.5rem 1rem', cursor: 'pointer', fontWeight: 600, fontSize: '0.875rem',
              }}>+ הוסף לצוות</button>
            </div>

            {showNewMember && (
              <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '0.75rem', padding: '1.25rem', marginBottom: '1.25rem' }}>
                <h3 style={{ margin: '0 0 1rem', fontSize: '0.95rem', color: '#f1f5f9' }}>חבר צוות חדש</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.25rem' }}>שם</label>
                    <input value={newMember.name} onChange={e => setNewMember(p => ({ ...p, name: e.target.value }))}
                      style={{ width: '100%', background: '#0f172a', border: '1px solid #475569', borderRadius: '0.375rem', padding: '0.5rem 0.75rem', color: '#e5e7eb', fontSize: '0.875rem', boxSizing: 'border-box' }} />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.25rem' }}>תפקיד</label>
                    <select value={newMember.role} onChange={e => setNewMember(p => ({ ...p, role: e.target.value as StudioRole }))}
                      style={{ width: '100%', background: '#0f172a', border: '1px solid #475569', borderRadius: '0.375rem', padding: '0.5rem 0.75rem', color: '#e5e7eb', fontSize: '0.875rem', boxSizing: 'border-box' }}>
                      {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.25rem' }}>אימייל</label>
                    <input type="email" value={newMember.email} onChange={e => setNewMember(p => ({ ...p, email: e.target.value }))}
                      style={{ width: '100%', background: '#0f172a', border: '1px solid #475569', borderRadius: '0.375rem', padding: '0.5rem 0.75rem', color: '#e5e7eb', fontSize: '0.875rem', boxSizing: 'border-box' }} />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', justifyContent: 'flex-end' }}>
                  <button onClick={() => setShowNewMember(false)} style={{ background: '#334155', color: '#94a3b8', border: 'none', borderRadius: '0.375rem', padding: '0.5rem 1rem', cursor: 'pointer' }}>ביטול</button>
                  <button onClick={createMember} disabled={saving || !newMember.name} style={{ background: '#6366f1', color: '#fff', border: 'none', borderRadius: '0.375rem', padding: '0.5rem 1rem', cursor: 'pointer', fontWeight: 600 }}>{saving ? '...' : 'הוסף'}</button>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem' }}>
              {members.map(m => (
                <div key={m.id} style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '0.75rem', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', position: 'relative' }}>
                  <button onClick={() => deleteMember(m.id)} style={{ position: 'absolute', top: '0.75rem', left: '0.75rem', background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
                  <div style={{ fontSize: '2rem', textAlign: 'center' }}>{ROLE_ICON[m.role]}</div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontWeight: 700, color: '#f1f5f9', fontSize: '1rem' }}>{m.name}</div>
                    <div style={{ color: '#94a3b8', fontSize: '0.8rem', marginTop: '0.25rem' }}>{ROLE_LABEL[m.role]}</div>
                    {m.email && <div style={{ color: '#64748b', fontSize: '0.75rem', marginTop: '0.25rem' }}>{m.email}</div>}
                  </div>
                </div>
              ))}
              {!loading && members.length === 0 && (
                <div style={{ gridColumn: '1/-1', textAlign: 'center', color: '#475569', padding: '3rem', fontSize: '0.95rem' }}>
                  אין חברי צוות עדיין. לחץ "+ הוסף לצוות" להתחלה.
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
