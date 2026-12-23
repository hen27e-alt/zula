import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';

interface Shot {
  id: string;
  project_id: string;
  shot_number: number;
  slug: string;
  shot_type: string;
  camera_movement: string;
  lens_mm?: number;
  duration_seconds?: number;
  action: string;
  dialogue?: string;
  frame_url?: string;
  generation_job_id?: string;
  status: string;
}

interface Project {
  id: string;
  title: string;
}

const SHOT_TYPE_SHORT: Record<string, string> = {
  extreme_wide: 'EWS', wide: 'WS', medium_wide: 'MWS', medium: 'MS',
  medium_close_up: 'MCU', close_up: 'CU', extreme_close_up: 'ECU',
  over_the_shoulder: 'OTS', insert: 'INS', aerial: 'AER', pov: 'POV',
};

const STATUS_COLOR: Record<string, string> = {
  draft: 'var(--border-hi)',
  approved: 'var(--accent)',
  generated: 'var(--green)',
  locked: 'var(--accent2)',
};

export function Timeline() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [totalDuration, setTotalDuration] = useState(0);
  const dragRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [proj, sh] = await Promise.all([
        fetch(`/api/v1/projects/${id}`).then(r => r.ok ? r.json() as Promise<Project> : null),
        fetch(`/api/v1/projects/${id}/shots`).then(r => r.ok ? r.json() as Promise<Shot[]> : []),
      ]);
      if (!proj) { navigate('/projects'); return; }
      setProject(proj);
      setShots(sh as Shot[]);
      setTotalDuration((sh as Shot[]).reduce((a, s) => a + (s.duration_seconds ?? 3), 0));
    } finally { setLoading(false); }
  }, [id, navigate]);

  useEffect(() => { void load(); }, [load]);

  // Drag-and-drop reorder
  function handleDragStart(shotId: string) {
    dragRef.current = shotId;
    setDragging(shotId);
  }

  function handleDragOver(e: React.DragEvent, shotId: string) {
    e.preventDefault();
    if (dragRef.current && dragRef.current !== shotId) {
      setDragOver(shotId);
    }
  }

  function handleDrop(e: React.DragEvent, targetId: string) {
    e.preventDefault();
    const srcId = dragRef.current;
    if (!srcId || srcId === targetId) { resetDrag(); return; }

    setShots(prev => {
      const srcIdx = prev.findIndex(s => s.id === srcId);
      const tgtIdx = prev.findIndex(s => s.id === targetId);
      if (srcIdx === -1 || tgtIdx === -1) return prev;
      const next = [...prev];
      const moved = next.splice(srcIdx, 1)[0]!;
      next.splice(tgtIdx, 0, moved);
      return next.map((s, i) => ({ ...s, shot_number: i + 1 }));
    });
    resetDrag();
  }

  function resetDrag() {
    setDragging(null);
    setDragOver(null);
    dragRef.current = null;
  }

  async function updateDuration(shotId: string, seconds: number) {
    if (seconds <= 0) return;
    await fetch(`/api/v1/shots/${shotId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ duration_seconds: seconds }),
    });
    setShots(prev => prev.map(s => s.id === shotId ? { ...s, duration_seconds: seconds } : s));
    setTotalDuration(prev => prev + (seconds - (shots.find(s => s.id === shotId)?.duration_seconds ?? 3)));
  }

  const selectedShot = shots.find(s => s.id === selected);

  if (loading) return <p style={{ color: 'var(--text-muted)', direction: 'rtl' }}>טוען timeline...</p>;
  if (!project) return null;

  return (
    <div style={{ direction: 'rtl' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '1.25rem' }}>
        <Link to={`/projects/${id}`} style={{ color: 'var(--text-muted)', textDecoration: 'none', fontSize: '0.85rem' }}>← חזרה לפרויקט</Link>
        <div>
          <div className="eyebrow">TIMELINE EDITOR</div>
          <h2 style={{ margin: 0, fontSize: '1.4rem', fontFamily: 'Space Grotesk, sans-serif' }}>{project.title}</h2>
        </div>
        <div style={{ marginRight: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {shots.length} shots · {totalDuration.toFixed(1)}s · {(totalDuration / 60).toFixed(1)} דקות
          </span>
          <a
            href={`/api/v1/projects/${id}/shots/export/otio`}
            download={`${project.title}.otio`}
            style={{ background: 'var(--surface2)', color: 'var(--text)', padding: '0.4rem 0.8rem', borderRadius: 7, fontSize: '0.78rem', textDecoration: 'none', border: '1px solid var(--border)' }}
          >↓ Export OTIO</a>
        </div>
      </div>

      {shots.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-dim)', background: 'var(--surface)', borderRadius: 14, border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '3rem', marginBottom: 12 }}>🎞</div>
          <p>אין shots בפרויקט זה.</p>
          <Link to={`/projects/${id}`} style={{ color: 'var(--accent)', textDecoration: 'none' }}>הוסף shots בטאב Storyboard</Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '1rem', alignItems: 'start' }}>
          {/* Timeline strip */}
          <div>
            {/* Duration bar */}
            <div style={{ display: 'flex', gap: 2, overflowX: 'auto', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
              {shots.map(s => {
                const pct = ((s.duration_seconds ?? 3) / totalDuration) * 100;
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelected(s.id)}
                    style={{
                      flexShrink: 0,
                      width: `${Math.max(pct, 3)}%`,
                      minWidth: 32,
                      height: 48,
                      background: selected === s.id ? 'var(--accent)' : (STATUS_COLOR[s.status] ?? 'var(--surface2)'),
                      borderRadius: 6,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      border: `1px solid ${selected === s.id ? 'var(--accent)' : 'var(--border)'}`,
                      transition: 'background 0.15s',
                      opacity: dragging === s.id ? 0.4 : 1,
                    }}
                  >
                    <span style={{ fontSize: '0.65rem', fontWeight: 700, color: selected === s.id ? '#0d0a00' : 'var(--text-muted)' }}>
                      {SHOT_TYPE_SHORT[s.shot_type] ?? s.shot_type.toUpperCase().slice(0, 3)}
                    </span>
                    <span style={{ fontSize: '0.6rem', color: selected === s.id ? '#0d0a00' : 'var(--text-dim)' }}>
                      {s.duration_seconds ?? 3}s
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Shot cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {shots.map((s, i) => (
                <div
                  key={s.id}
                  draggable
                  onDragStart={() => handleDragStart(s.id)}
                  onDragOver={e => handleDragOver(e, s.id)}
                  onDrop={e => handleDrop(e, s.id)}
                  onDragEnd={resetDrag}
                  onClick={() => setSelected(selected === s.id ? null : s.id)}
                  style={{
                    display: 'flex',
                    gap: 10,
                    padding: '0.6rem 0.75rem',
                    background: selected === s.id ? 'var(--accent-dim)' : dragOver === s.id ? 'var(--surface2)' : 'var(--surface)',
                    border: `1px solid ${selected === s.id ? 'var(--accent)' : dragOver === s.id ? 'var(--border-hi)' : 'var(--border)'}`,
                    borderRadius: 10,
                    cursor: 'grab',
                    transition: 'background 0.12s, border-color 0.12s',
                    opacity: dragging === s.id ? 0.4 : 1,
                  }}
                >
                  {/* Frame thumbnail */}
                  <div style={{ width: 72, height: 42, borderRadius: 6, overflow: 'hidden', background: 'var(--bg2)', flexShrink: 0 }}>
                    {s.frame_url
                      ? <img src={s.frame_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)', fontSize: '0.9rem' }}>{i + 1}</div>
                    }
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 2 }}>
                      <strong style={{ fontSize: '0.8rem' }}>Shot {s.slug || s.shot_number}</strong>
                      <span style={{ fontSize: '0.68rem', background: 'var(--surface2)', borderRadius: 4, padding: '1px 5px', color: 'var(--text-muted)' }}>
                        {SHOT_TYPE_SHORT[s.shot_type] ?? s.shot_type}
                      </span>
                      <span style={{ fontSize: '0.68rem', background: 'var(--surface2)', borderRadius: 4, padding: '1px 5px', color: 'var(--text-muted)' }}>
                        {s.camera_movement}
                      </span>
                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: STATUS_COLOR[s.status] ?? 'var(--border)', marginRight: 'auto' }} />
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {s.action}
                    </p>
                  </div>

                  <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.duration_seconds ?? 3}s</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Inspector panel */}
          <div className="card" style={{ position: 'sticky', top: 'calc(var(--header-h) + 1rem)' }}>
            {selectedShot ? (
              <div>
                <div className="eyebrow" style={{ marginBottom: 8 }}>Inspector</div>
                <h3 style={{ margin: '0 0 12px', fontFamily: 'Space Grotesk, sans-serif', fontSize: '1.1rem' }}>
                  Shot {selectedShot.slug || selectedShot.shot_number}
                </h3>

                {selectedShot.frame_url && (
                  <img src={selectedShot.frame_url} alt="" style={{ width: '100%', borderRadius: 8, marginBottom: 12, objectFit: 'cover', aspectRatio: '16/9' }} />
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    ['סוג shot', SHOT_TYPE_SHORT[selectedShot.shot_type] ?? selectedShot.shot_type],
                    ['תנועת מצלמה', selectedShot.camera_movement],
                    ['סטטוס', selectedShot.status],
                    ...(selectedShot.lens_mm ? [['עדשה', `${selectedShot.lens_mm}mm`]] : []),
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>{k}</span>
                      <span>{v}</span>
                    </div>
                  ))}

                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 4 }}>משך (שניות)</label>
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      defaultValue={selectedShot.duration_seconds ?? 3}
                      onBlur={e => void updateDuration(selectedShot.id, parseFloat(e.target.value))}
                    />
                  </div>

                  <div style={{ background: 'var(--surface2)', borderRadius: 8, padding: '0.6rem', fontSize: '0.8rem', lineHeight: 1.5 }}>
                    <div style={{ color: 'var(--text-muted)', marginBottom: 3, fontSize: '0.72rem' }}>Action</div>
                    {selectedShot.action}
                  </div>

                  {selectedShot.dialogue && (
                    <div style={{ background: 'var(--surface2)', borderRadius: 8, padding: '0.6rem', fontSize: '0.8rem', fontStyle: 'italic', lineHeight: 1.5 }}>
                      <div style={{ color: 'var(--text-muted)', marginBottom: 3, fontSize: '0.72rem', fontStyle: 'normal' }}>Dialogue</div>
                      "{selectedShot.dialogue}"
                    </div>
                  )}

                  {!selectedShot.frame_url && (
                    <button
                      onClick={async () => {
                        const res = await fetch(`/api/v1/shots/${selectedShot.id}/generate-frame`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ prompt: selectedShot.action }),
                        });
                        if (res.ok) {
                          setShots(prev => prev.map(s => s.id === selectedShot.id ? { ...s, generation_job_id: 'pending' } : s));
                        }
                      }}
                      style={{ background: 'var(--accent)', color: '#0d0a00', border: 'none', borderRadius: 7, padding: '0.5rem 1rem', fontWeight: 700, cursor: 'pointer', fontSize: '0.8rem' }}
                    >✦ צור פריים</button>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '1.5rem 0', color: 'var(--text-dim)' }}>
                <div style={{ fontSize: '1.8rem', marginBottom: 8 }}>🎞</div>
                <p style={{ fontSize: '0.82rem' }}>לחץ על shot לעריכה</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
