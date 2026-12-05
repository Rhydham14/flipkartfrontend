import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import AuthGate from './components/AuthGate.jsx';
import './styles.css';
import { applyTheme } from './components/theme.js';
applyTheme(); // before first paint, so there is no light flash in dark mode

createRoot(document.getElementById('root')).render(
  <>
    <BrowserRouter>
      <AuthGate><App /></AuthGate>
    </BrowserRouter>
  </>
);
