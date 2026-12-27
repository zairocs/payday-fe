import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import '@fontsource-variable/hanken-grotesk/index.css';
import './index.css';
import { trackInputMode } from './lib/inputMode';

trackInputMode();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
