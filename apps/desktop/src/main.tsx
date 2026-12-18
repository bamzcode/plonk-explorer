import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { isDemo } from './lib/platform';
import { runSplash, splashFailed } from './lib/splash';
import { currentTheme, restoreTheme } from './lib/theme';
import { describeSurface, paintWindow } from './lib/window';

import './styles.css';

runSplash(import.meta.env.VITE_APP_VERSION);
restoreTheme();
describeSurface();
paintWindow(currentTheme());

async function start() {
  // Sample data in place of the backend, to show the app in a browser; a build never holds it.
  if (import.meta.env.DEV && isDemo) await (await import('./demo')).startDemo();
  const { App } = await import('./App');
  const root = document.getElementById('root');
  if (!root) throw new Error('missing #root element');
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

start().catch(splashFailed);
