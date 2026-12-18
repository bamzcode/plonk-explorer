/** What draws the window around the app, which says where its buttons go. */
export type Chrome = 'mac' | 'windows' | 'linux' | 'page';

/** The app on sample data in a browser tab (`pnpm dev:web`, then `/?demo`): never in a build. */
export const isDemo = import.meta.env.DEV && new URLSearchParams(location.search).has('demo');

function detect(): Chrome {
  const agent = navigator.userAgent;
  if (isDemo || !('__TAURI_INTERNALS__' in window)) return 'page';
  if (agent.includes('Mac OS X')) return 'mac';
  return agent.includes('Windows') ? 'windows' : 'linux';
}

export const chrome: Chrome = detect();

/** The command key as this system writes it. */
export const isMac = /Mac OS X|Macintosh/.test(navigator.userAgent);

/** A shortcut as this system writes it: `Ctrl+K`, or `⌘K` on a Mac. */
export function shortcut(keys: string): string {
  if (!isMac) return keys;
  return keys.replace('Ctrl+', '⌘').replace('Alt+', '⌥').replace('Shift+', '⇧');
}

/** How the file manager is called here. */
export const fileManager = isMac ? 'Finder' : 'the file manager';
