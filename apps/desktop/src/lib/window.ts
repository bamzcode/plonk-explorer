// The window itself: its buttons where the app draws them, its look, and asking before it closes.
import { getCurrentWindow } from '@tauri-apps/api/window';

import { chrome } from './platform';
import type { Theme } from './theme';

const inApp = chrome !== 'page';

export function minimise(): void {
  if (inApp) void getCurrentWindow().minimize();
}

export function toggleMaximise(): void {
  if (inApp) void getCurrentWindow().toggleMaximize();
}

export function closeWindow(): void {
  if (inApp) void getCurrentWindow().close();
}

/** Closes for good, without asking again. */
export function destroyWindow(): void {
  if (inApp) void getCurrentWindow().destroy();
}

/** The system's own glass follows the look of the app. */
export function paintWindow(theme: Theme): void {
  if (inApp) void getCurrentWindow().setTheme(theme === 'dark' ? 'dark' : 'light');
}

/** Says what is behind the window, which the styles need to know (see `data-surface` in styles.css). */
export function describeSurface(): void {
  let surface = 'native';
  if (chrome === 'page') surface = 'page';
  else if (chrome === 'linux') surface = 'solid';
  document.documentElement.dataset.surface = surface;
}

/** Asks `mayClose` before the window closes; returns what stops asking. */
export function onClose(mayClose: () => boolean): () => void {
  if (!inApp) return () => undefined;
  const stop = getCurrentWindow().onCloseRequested((event) => {
    if (!mayClose()) event.preventDefault();
  });
  return () => void stop.then((unlisten) => unlisten());
}
