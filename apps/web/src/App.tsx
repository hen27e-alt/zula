import React from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard.js';
import { Jobs } from './pages/Jobs.js';
import { Engines } from './pages/Engines.js';
import Studio from './pages/Studio.js';

export function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <header className="header">
          <h1 className="logo">ZULA</h1>
          <nav className="nav">
            <NavLink to="/" end>לוח בקרה</NavLink>
            <NavLink to="/studio">סטודיו</NavLink>
            <NavLink to="/jobs">משימות</NavLink>
            <NavLink to="/engines">מנועים</NavLink>
          </nav>
        </header>
        <main className="main">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/studio" element={<Studio />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/engines" element={<Engines />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
