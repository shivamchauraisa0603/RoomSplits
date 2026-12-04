import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore service worker registration errors in unsupported environments
    });
  });
}

// Pre-warm backend immediately on app open when frontend is hosted separately (e.g. Vercel)
if (import.meta.env.VITE_API_URL) {
  fetch(`${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/health`, { credentials: 'omit' }).catch(() => {
    // Best-effort wake-up call
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
