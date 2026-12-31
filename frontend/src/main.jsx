import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { watchForInstall } from './utils/install';
import './index.css';
import './styles/theme.css';
import './styles/app.css';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

watchForInstall();

// Registered up front so an installed FoodLoop shows its offline page with no connection
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
