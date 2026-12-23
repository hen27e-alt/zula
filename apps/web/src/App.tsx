import React from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard.js';
import { Jobs } from './pages/Jobs.js';
import { Engines } from './pages/Engines.js';
import Studio from './pages/Studio.js';
import { StoryStudio } from './pages/StoryStudio.js';
import { Projects } from './pages/Projects.js';
import { ProjectDetail } from './pages/ProjectDetail.js';
import { Timeline } from './pages/Timeline.js';

export function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <header className="header">
          <h1 className="logo">ZULA</h1>
          <nav className="nav">
            <NavLink to="/" end>לוח בקרה</NavLink>
            <NavLink to="/projects">פרויקטים</NavLink>
            <NavLink to="/story">כותבים</NavLink>
            <NavLink to="/studio">הפקות</NavLink>
            <NavLink to="/jobs">משימות</NavLink>
            <NavLink to="/engines">מנועים</NavLink>
          </nav>
        </header>
        <main className="main">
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
        </main>
      </div>
    </BrowserRouter>
  );
}
