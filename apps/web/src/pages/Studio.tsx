import { useState, useEffect } from 'react';
import { apiFetch } from '../lib/api.js';

const API = '';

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
  const [tab, setTab] = useState<'campaigns' | 'team'>('campaigns');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [showNewMember, setShowNewMember] = useState(false);
  const [newCampaign, setNewCampaign] = useState({ title: '', client: '', brand: '', deadline: '' });
  const [newMember, setNewMember] = useState({ name: '', role: 'producer' as StudioRole, email: '' });
  const [saving, setSaving] = useState(false);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  async function loadAll() {
    setLoading(true);
    try {
      const [cr, mr] = await Promise.all([
        apiFetch(`${API}/api/v1/studio/campaigns`, { headers }).then(r => r.json()),
        apiFetch(`${API}/api/v1/studio/members`, { headers }).then(r => r.json()),
      ]);
      setCampaigns((cr as { campaigns: Campaign[] }).campaigns ?? []);
      setMembers((mr as { members: Member[] }).members ?? []);
    } catch { /* silent */ }
    setLoading(false);
  }

  useEffect(() => { void loadAll(); }, []);

  async function createCampaign() {
    if (!newCampaign.title || !newCampaign.client) return;
    setSaving(true);
    await apiFetch(`${API}/api/v1/studio/campaigns`, {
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
    await apiFetch(`${API}/api/v1/studio/members`, {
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
    await apiFetch(`${API}/api/v1/studio/campaigns/${id}`, { method: 'DELETE', headers });
    void loadAll();
  }

  async function deleteMember(id: string) {
    if (!confirm('להסיר חבר צוות?')) return;
    await apiFetch(`${API}/api/v1/studio/members/${id}`, { method: 'DELETE', headers });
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
          {(['campaigns', 'team'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '0.5rem 1.25rem', borderRadius: '0.5rem', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.875rem',
              background: tab === t ? '#6366f1' : '#1e293b', color: tab === t ? '#fff' : '#94a3b8',
              transition: 'all 0.15s',
            }}>
              {t === 'campaigns' ? '📁 קמפיינים' : '👥 צוות'}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: '1.5rem 2rem' }}>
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
