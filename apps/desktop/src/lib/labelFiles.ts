import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';

import { saveExport } from './catalog';
import { addShared, labels, shareText } from './labels';

const filters = [{ name: 'Plonk Explorer tags', extensions: ['json'] }];

/** Asks where to save your nicknames and tags, to give to others; where they went, or null. */
export async function shareLabels(): Promise<string | null> {
  const path = await save({ title: 'Share your tags', defaultPath: 'plonk-tags.json', filters });
  if (!path) return null;
  await saveExport(path, shareText(labels()));
  return path;
}

/** Asks for a tags file someone shared and adds it to yours; how many changed, or null when given up. */
export async function addSharedLabels(): Promise<number | null> {
  const path = await open({ title: 'Add shared tags', filters });
  if (typeof path !== 'string') return null;
  return addShared(await invoke<string>('read_labels', { path }));
}
