import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import '@fontsource-variable/hanken-grotesk/index.css';
import './index.css';
import { apiClient } from './lib/api/client';
import { trackInputMode } from './lib/inputMode';
import { useAuthStore } from './store/authStore';

trackInputMode();
// Before the first render, so a refresh stays on the same page.
useAuthStore.setState({ user: apiClient.restoreSession() });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
