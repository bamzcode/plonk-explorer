/** A short message at the bottom of the window: what was done, or why it was not. */
export type Toast = {
  id: number;
  text: string;
  tone: 'done' | 'problem';
  /** What was written, to show in the file manager. */
  path?: string;
};

let toasts: Toast[] = [];
let last = 0;
const listeners = new Set<() => void>();

function publish(next: Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export function currentToasts(): Toast[] {
  return toasts;
}

export function onToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function dismissToast(id: number): void {
  publish(toasts.filter((toast) => toast.id !== id));
}

/** Says something for a few seconds; a problem stays longer, as there is more to read. */
export function toast(text: string, options: { tone?: Toast['tone']; path?: string } = {}): void {
  last += 1;
  const id = last;
  const { tone = 'done', path } = options;
  publish([...toasts.slice(-2), { id, text, tone, path }]);
  setTimeout(() => dismissToast(id), tone === 'done' ? 5000 : 9000);
}

/** The name at the end of a path, and the folder it is in: "surfvan.glb", "Exports". */
export function splitPath(path: string): { name: string; folder: string } {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return { name: parts.at(-1) ?? path, folder: parts.at(-2) ?? '' };
}

/** Says where something was saved. */
export function toastSaved(path: string): void {
  const { name, folder } = splitPath(path);
  toast(folder ? `Saved ${name} to ${folder}` : `Saved ${name}`, { path });
}

export function toastProblem(error: unknown): void {
  toast(error instanceof Error ? error.message : String(error), { tone: 'problem' });
}
