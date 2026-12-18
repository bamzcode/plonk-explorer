// The loading screen of index.html: on show for a moment at every start, while the app loads behind it.

/** How long it shows, in ms, counted from when it is first seen. Loading counts in it, and is never added to it. */
const SHOWN_FOR = 2100;
/** Past this the app shows whatever its state, so that a folder that never answers cannot lock anyone out. */
const AT_MOST = 20_000;
/** The way out, through the window in the logo. The app is seen from its first moments. */
const LEAVING = 600;
const FADING = 200;

/** How long it still has to show at `now`, for a screen first seen at `from`: nothing once loading took longer. */
export const leftToShow = (from: number, now: number) => Math.max(0, from + SHOWN_FOR - now);

/** When this script began: the stand-in for `firstSeen` where nothing is animated (less motion asked for). */
const began = performance.now();
let seen: number | null = null;

/** When the logo was first drawn: the start of its own animation, on the page's clock. */
function firstSeen(): number {
  const start = document.querySelector('.splash-mark')?.getAnimations()[0]?.startTime;
  if (seen === null && typeof start === 'number') seen = start;
  return seen ?? began;
}

/** The middle of the window in the P, in the logo's own units, and the half of its side less its rounded corners. */
const WINDOW = { x: 128, y: 86, half: 27 };

/** How close the view is at `part` (0 to 1) of the way out, 1 being where it starts and `end` where nothing but the app shows. */
export function closeness(part: number, end: number): number {
  // Slow to leave, then steady: even steps of a zoom are even steps of its logarithm.
  const eased = part < 0.5 ? 2 * part ** 2 : 1 - (2 - 2 * part) ** 2 / 2;
  return end ** eased;
}

/** Goes through the window in the P. The app is ready by now, so the page can draw each step itself, sharp at any size. */
function goThrough(splash: HTMLElement): void {
  const mark = splash.querySelector('.splash-mark')?.getBoundingClientRect();
  const group = splash.querySelector('.splash-door g');
  const pane = splash.querySelector<SVGElement>('.splash-pane');
  const colours = splash.querySelectorAll<SVGElement>('.splash-lime, .splash-pink');
  const block = splash.querySelector('.splash-block');
  if (!mark || !group || !pane || !block) return;
  const unit = mark.width / 196;
  const [x, y] = [mark.left + (WINDOW.x - 30) * unit, mark.top + (WINDOW.y - 12) * unit];
  const reach = Math.max(x, window.innerWidth - x, y, window.innerHeight - y);
  const end = reach / (WINDOW.half * unit);
  // The block may be in the middle of a turn.
  const turned = new DOMMatrix(getComputedStyle(block).transform);
  const angle = (Math.atan2(turned.b, turned.a) * 180) / Math.PI;
  splash.querySelector('.splash-pink')?.setAttribute('transform', `rotate(${angle} 188 208)`);

  let start: number | null = null;
  const step = (now: number) => {
    start ??= now;
    const part = Math.min(1, (now - start) / LEAVING);
    const scale = unit * closeness(part, end);
    group.setAttribute('transform', `translate(${x} ${y}) scale(${scale}) translate(${-WINDOW.x} ${-WINDOW.y})`);
    pane.style.opacity = String(Math.max(0, 1 - part * 4));
    // The logo gives way to the dark as it grows: filling the screen with lime would be a flash.
    const near = Math.min(1, Math.max(0, (part - 0.2) / 0.28));
    for (const colour of colours) colour.style.opacity = String(1 - near);
    if (part < 1) requestAnimationFrame(step);
    else splash.remove();
  };
  step(performance.now());
}

let settle: (() => void) | null = null;
const timers = new Set<number>();

/** The app has what it needs to be looked at. */
export function appReady(): void {
  settle?.();
}

/** Says what went wrong in place of loading for ever. */
export function splashFailed(error: unknown): void {
  settle = null;
  for (const timer of timers) window.clearTimeout(timer);
  const splash = document.getElementById('splash');
  if (splash) splash.dataset['state'] = 'failed';
  const note = splash?.querySelector('.splash-note');
  if (note) note.textContent = `Plonk Explorer could not open: ${String(error)}`;
}

/** Takes the loading screen away once the app is ready and it has been seen for long enough. */
export function runSplash(version: string): void {
  const splash = document.getElementById('splash');
  const app = document.getElementById('root');
  if (!splash || !app) return;
  const [label, note] = [splash.querySelector('.splash-version'), splash.querySelector('.splash-note')];
  if (label) label.textContent = `Version ${version}`;
  // Nothing behind it takes the keyboard meanwhile.
  app.inert = true;

  const waiting = window.setTimeout(
    () => {
      splash.dataset['state'] = 'waiting';
      if (note) note.textContent = 'Opening your game…';
    },
    leftToShow(firstSeen(), performance.now()) + 300,
  );
  timers.add(waiting);

  const leave = () => {
    window.clearTimeout(waiting);
    app.inert = false;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) goThrough(splash);
    splash.dataset['state'] = still ? 'fading' : 'leaving';
    // Also when nothing is drawn, as in a window that is hidden.
    window.setTimeout(() => splash.remove(), still ? FADING : LEAVING + 200);
  };

  const limit = window.setTimeout(() => settle?.(), AT_MOST);
  timers.add(limit);
  settle = () => {
    settle = null;
    window.clearTimeout(limit);
    const left = leftToShow(firstSeen(), performance.now());
    if (left === 0) leave();
    else window.setTimeout(leave, left);
  };
}
