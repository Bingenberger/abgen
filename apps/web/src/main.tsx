import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { installFontFaces } from './fonts/fontFaces.js';
import './styles.css';

installFontFaces();

const container = document.getElementById('app');
if (!container) {
  throw new Error('Container #app fehlt im HTML');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
