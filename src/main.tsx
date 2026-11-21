import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './ui.css';

const root = document.getElementById('root') as HTMLElement;

function showFailure(err: unknown) {
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  root.innerHTML = '';
  const box = document.createElement('div');
  box.setAttribute('role', 'alert');
  box.style.cssText = 'font:16px system-ui,sans-serif;padding:24px;max-width:560px;margin:auto;color:#04524a';
  box.textContent = `CodePath Academy could not start. ${msg}`;
  root.appendChild(box);
}

window.addEventListener('error', (e) => { if (!root.children.length) showFailure(e.error ?? e.message); });

import('./App')
  .then(({ default: App }) => {
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  })
  .catch(showFailure);
