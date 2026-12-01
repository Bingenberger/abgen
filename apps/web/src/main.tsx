import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { FIELD_CSS } from '@abgen/render/styles';
import { installFontFaces } from './fonts/fontFaces.js';
import '@fontsource-variable/nunito';
import './styles.css';
import './workspace.css';

installFontFaces();

// Felder sehen im Editor aus wie im Druck: derselbe Stil aus @abgen/render.
const fieldStyles = document.createElement('style');
fieldStyles.dataset.abgen = 'fields';
fieldStyles.textContent = FIELD_CSS;
document.head.append(fieldStyles);

const container = document.getElementById('app');
if (!container) {
  throw new Error('Container #app fehlt im HTML');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/**
 * Früher lief hier ein Service Worker für das digitale Arbeitsblatt (Offline).
 * Vorhandene Registrierungen werden abgemeldet; `public/sw.js` ist nur noch ein
 * Abschalter für Geräte, die ihn bereits haben.
 */
if ('serviceWorker' in navigator) {
  void navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => Promise.all(registrations.map((entry) => entry.unregister())))
    .catch(() => undefined);
}
