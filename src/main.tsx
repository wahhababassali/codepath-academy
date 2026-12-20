import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './ui.css';
import './skeleton.css';
import './profile.css';
import './globe.css'; 
import './nav.css';

import { hashFromPath } from './lib/routeMemory';

// A plain address such as /dashboard is a route of the hash router: keep it instead of landing on the home page.
if (/^https?:$/.test(location.protocol)) {
  const fixed = hashFromPath(location.pathname, location.search, location.hash);
  if (fixed) history.replaceState(null, '', fixed);
}

const root = document.getElementById('root') as HTMLElement;

function showFailure(err: unknown) {
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  root.innerHTML = '';
  const box = document.createElement('div');
  box.setAttribute('role', 'alert');
  box.style.cssText = 'font:16px system-ui,sans-serif;padding:24px;max-width:560px;margin:auto;color:#04524a';
  box.textContent = `CodePath Academy could not start. ${msg} `;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Retry';
  retry.style.cssText = 'font:inherit;padding:8px 16px;margin-top:12px;display:block;cursor:pointer';
  retry.onclick = () => location.reload();
  box.appendChild(retry);
  root.appendChild(box);
}

window.addEventListener('error', (e) => { if (!root.children.length || root.querySelector('#boot')) showFailure(e.error ?? e.message); });

// If the app has not replaced the boot placeholder after 12 s, say so and offer Retry.
window.setTimeout(() => {
  const msg = root.querySelector<HTMLElement>('#boot .boot-msg');
  if (msg) msg.hidden = false;
}, 12000);

import('./App')
  .then(({ default: App }) => {
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  })
  .catch(showFailure);
