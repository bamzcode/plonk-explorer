import { revealItemInDir } from '@tauri-apps/plugin-opener';

import { toast, toastProblem, toastSaved } from './toast';

/** Puts `text` on the clipboard, and says so. */
export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
  toast(`Copied ${text.length > 60 ? `${text.slice(0, 57)}…` : text}`);
}

/** Shows a file or folder on disk in the system's file manager. */
export function reveal(path: string): Promise<void> {
  return revealItemInDir(path).catch(toastProblem);
}

/** Runs an export that answers with where it went (null: the user gave up), and says how it ended. */
export function runExport(save: () => Promise<string | null>): void {
  save().then((path) => {
    if (path) toastSaved(path);
  }, toastProblem);
}
