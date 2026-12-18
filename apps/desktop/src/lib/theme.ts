/** The two looks of the app. Dark is the default; the choice is remembered. */
export type Theme = 'dark' | 'bright';

const key = 'plonk.theme';

const listeners = new Set<() => void>();

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'bright' ? 'bright' : 'dark';
}

/** Puts the remembered look on the page; call it before the first render. */
export function restoreTheme(): void {
  document.documentElement.dataset.theme = localStorage.getItem(key) === 'bright' ? 'bright' : 'dark';
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(key, theme);
  for (const listener of listeners) listener();
}

/** Calls `listener` at every change of look; returns what stops it. */
export function onThemeChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The value of a colour token now (`--app-stage`…), as CSS writes it: for canvases, WebGL and the code
 * editor. `from`: a part of the page with a look of its own. */
export function token(name: `--${string}`, from: Element = document.documentElement): string {
  return getComputedStyle(from).getPropertyValue(name).trim();
}
