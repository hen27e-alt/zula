import React from 'react';
import { BrowserRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard.js';
import { Jobs } from './pages/Jobs.js';
import { Engines } from './pages/Engines.js';
import { StoryStudio } from './pages/StoryStudio.js';

const navItems = [
  { to: '/', label: 'סקירה כללית', icon: '◫', end: true },
  { to: '/story', label: 'חדר הכותבים', icon: '✎' },
  { to: '/jobs', label: 'תור הפקה', icon: '▤' },
  { to: '/engines', label: 'מנועי יצירה', icon: '◈' },
];

function Shell() {
  const location = useLocation();
  const current = navItems.find(item => item.to === location.pathname);
  return <div className="app-shell" dir="rtl">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">Z</div><div><div className="brand-name">ZOULA</div><div className="brand-subtitle">AI CINEMATIC STUDIO</div></div></div>
      <div className="workspace-label">סביבת עבודה</div>
      <nav className="side-nav" aria-label="ניווט ראשי">
        {navItems.map(item => <NavLink key={item.to} to={item.to} end={item.end} className={({isActive}) => isActive ? 'side-link active' : 'side-link'}><span className="side-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span></NavLink>)}
      </nav>
      <div className="sidebar-spacer" />
      <div className="sidebar-status"><span className="status-orb" /><div><strong>סביבת ZOULA</strong><small>ממשק הפקה מקומי</small></div></div>
      <div className="sidebar-footer">ZOULA STUDIO <span>v0.1</span></div>
    </aside>
    <div className="main-column">
      <header className="topbar"><div><div className="breadcrumb">ZOULA <span>/</span> {current?.label ?? 'סטודיו'}</div><div className="topbar-title">{current?.label ?? 'סטודיו'}</div></div><div className="topbar-actions"><span className="topbar-chip"><span className="status-orb" /> סביבת עבודה</span><div className="avatar">ה</div></div></header>
      <main className="main-content"><Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/story" element={<StoryStudio />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/engines" element={<Engines />} />
        <Route path="*" element={<Dashboard />} />
      </Routes></main>
    </div>
  </div>;
}
export function App() { return <BrowserRouter><Shell /></BrowserRouter>; }
