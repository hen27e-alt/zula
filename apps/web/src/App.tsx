import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FolderOpen, Cpu, Briefcase,
  Clapperboard, PenTool, Layers, Zap, Keyboard, X,
} from 'lucide-react';
import { Dashboard } from './pages/Dashboard.js';
import { Jobs } from './pages/Jobs.js';
import { Engines } from './pages/Engines.js';
import Studio from './pages/Studio.js';
import { StoryStudio } from './pages/StoryStudio.js';
import { Projects } from './pages/Projects.js';
import { ProjectDetail } from './pages/ProjectDetail.js';
import { Timeline } from './pages/Timeline.js';
import { ToastProvider } from './components/Toast.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import './styles/global.css';

type ApiStatus = { status: string; engines_registered?: number; jobs_total?: number };

function KbdHelp({ onClose }: { onClose: () => void }) {
  return (
    <div className="kbd-overlay" onClick={onClose}>
      <div className="kbd-modal" onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <h2 style={{ margin: 0 }}>קיצורי מקלדת</h2>
          <button className="btn-icon" onClick={onClose}><X size={15} /></button>
        </div>
        {[
          { key: 'G + D', label: 'לוח בקרה' },
          { key: 'G + P', label: 'פרויקטים' },
          { key: 'G + J', label: 'משימות' },
          { key: 'G + E', label: 'מנועים' },
          { key: 'G + S', label: 'תסריטאות' },
          { key: '?', label: 'הצג/הסתר עזרה זו' },
        ].map(({ key, label }) => (
          <div className="kbd-row" key={key}>
            <span>{label}</span>
            <kbd>{key}</kbd>
          </div>
        ))}
      </div>
    </div>
  );
}

function Sidebar({ enginesCount, jobsCount, apiOnline }: { enginesCount: number; jobsCount: number; apiOnline: boolean }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-mark">Z</div>
        <span className="sidebar-logo-text">ZOULA</span>
        <span className="sidebar-logo-version">v0.1</span>
      </div>

      <nav className="sidebar-nav">
        <span className="nav-section-label">סטודיו</span>

        <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <LayoutDashboard size={16} /><span>לוח בקרה</span>
        </NavLink>

        <NavLink to="/projects" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <FolderOpen size={16} /><span>פרויקטים</span>
        </NavLink>

        <NavLink to="/story" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <PenTool size={16} /><span>תסריטאות</span>
        </NavLink>

        <NavLink to="/studio" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <Clapperboard size={16} /><span>הפקות</span>
        </NavLink>

        <span className="nav-section-label">מערכת</span>

        <NavLink to="/jobs" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <Layers size={16} /><span>משימות</span>
          {jobsCount > 0 && <span className="nav-link-badge">{jobsCount}</span>}
        </NavLink>

        <NavLink to="/engines" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <Cpu size={16} /><span>מנועים</span>
          {enginesCount > 0 && <span className="nav-link-badge">{enginesCount}</span>}
        </NavLink>
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-status">
          <span className={`status-dot ${apiOnline ? 'online' : 'offline'}`} />
          <span>{apiOnline ? 'API מחובר' : 'API מנותק'}</span>
          <Zap size={12} style={{ marginRight: 'auto', opacity: 0.4 }} />
        </div>
        <div style={{ marginTop: '0.4rem', textAlign: 'center', paddingRight: '0.5rem' }}>
          <span style={{ fontSize: '10px', color: 'var(--text-dim)' }}>? — קיצורי מקלדת</span>
        </div>
      </div>
    </aside>
  );
}

function AppShell() {
  const navigate = useNavigate();
  const [api, setApi] = useState<ApiStatus | null>(null);
  const [showKbd, setShowKbd] = useState(false);
  const [gMode, setGMode] = useState(false);
  const gTimer = useState<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const poll = () => {
      fetch('/health').then(r => r.json()).then(setApi).catch(() => null);
    };
    poll();
    const id = setInterval(poll, 15000);
    return () => clearInterval(id);
  }, []);

  const handleKey = useCallback((e: KeyboardEvent) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return;
    if (e.key === '?') { setShowKbd(p => !p); return; }
    if (e.key === 'Escape') { setShowKbd(false); return; }

    if (e.key === 'g' || e.key === 'G') {
      setGMode(true);
      if (gTimer[0]) clearTimeout(gTimer[0]);
      gTimer[0] = setTimeout(() => setGMode(false), 1200);
      return;
    }
    if (gMode) {
      setGMode(false);
      if (gTimer[0]) clearTimeout(gTimer[0]);
      const map: Record<string, string> = { d: '/', p: '/projects', j: '/jobs', e: '/engines', s: '/story' };
      const target = map[e.key.toLowerCase()];
      if (target) navigate(target);
    }
  }, [gMode, navigate]);

  useEffect(() => {
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleKey]);

  const apiOnline = api?.status === 'ok' || api?.status === 'degraded';

  return (
    <div className="app">
      <Sidebar
        enginesCount={api?.engines_registered ?? 0}
        jobsCount={0}
        apiOnline={apiOnline}
      />
      <main className="main">
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/projects/:id/timeline" element={<Timeline />} />
            <Route path="/story" element={<StoryStudio />} />
            <Route path="/studio" element={<Studio />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/engines" element={<Engines />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {showKbd && <KbdHelp onClose={() => setShowKbd(false)} />}
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </BrowserRouter>
  );
}
