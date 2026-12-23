import React, { useEffect, useState } from 'react';
import type { EngineCapabilities } from '@zula/contracts';
import { apiFetch } from '../lib/api.js';

const ENGINE_IDS = ['story', 'image', 'video', 'voice', 'lipsync', 'editing', 'quality'];
const ENGINE_NAMES: Record<string, string> = {
  story: 'עלילה וסקריפט',
  image: 'יצירת תמונות',
  video: 'יצירת וידאו',
  voice: 'קול ודיבוב',
  lipsync: 'סנכרון שפתיים',
  editing: 'עריכה',
  quality: 'בקרת איכות',
};

export function Engines() {
  const [caps, setCaps] = useState<Record<string, EngineCapabilities>>({});

  useEffect(() => {
    ENGINE_IDS.forEach(id => {
      apiFetch(`/api/v1/engines/${id}/capabilities`)
        .then(r => r.json())
        .then((d: EngineCapabilities) => setCaps(prev => ({ ...prev, [id]: d })))
        .catch(() => null);
    });
  }, []);

  return (
    <div>
      <h2 className="page-title">מנועי AI</h2>
      <div className="engine-grid">
        {ENGINE_IDS.map(id => {
          const cap = caps[id];
          return (
            <div key={id} className="card engine-card">
              <div className="engine-name">{ENGINE_NAMES[id]}</div>
              <span className="badge badge-muted">{id}</span>
              {cap && (
                <ul className="engine-features">
                  {cap.features.map(f => <li key={f}>{f}</li>)}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
