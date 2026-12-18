// Every way out of the app for files of the game: what each can be saved as, and saving it.
import { saveExport } from './catalog';
import { type BatchFormat, type BatchReport, exportBatch } from './export';
import type { Entry } from './fs';
import { modelPreview } from './model';
import { METADATA_TYPES, MODEL_TYPES, OBJECT_TYPE, TEXT_TYPES, TEXTURE_TYPES } from './types';

export type ExportForm = BatchFormat | 'obj';

export type FormChoice = { id: ExportForm; label: string; about: string };

const forms: Record<ExportForm, Omit<FormChoice, 'id'>> = {
  glb: { label: 'glTF model', about: 'Opens in Blender, textures included' },
  obj: { label: 'OBJ model', about: 'Only the shape, opens almost anywhere' },
  png: { label: 'Pictures', about: 'Every texture as PNG, ready to look at or edit' },
  dds: { label: 'Game textures', about: 'Every texture as DDS, with its smaller copies' },
  text: { label: 'Readable text', about: 'As XML, JSON or plain text' },
  raw: { label: 'Original file', about: 'Exactly as the game keeps it, unpacked' },
};

/** What `entries` can be saved as, the most useful first. */
export function formsOf(entries: Entry[]): FormChoice[] {
  const types = new Set(entries.map((entry) => entry.typeName ?? ''));
  const has = (set: ReadonlySet<string>) => [...types].some((type) => set.has(type));
  const ids: ExportForm[] = [];
  if (has(MODEL_TYPES)) ids.push('glb', 'obj');
  else if (types.has(OBJECT_TYPE)) ids.push('glb');
  if (has(TEXTURE_TYPES) || types.has('PNG Image') || has(MODEL_TYPES)) ids.push('png');
  if (has(TEXTURE_TYPES)) ids.push('dds');
  if (has(TEXT_TYPES) || has(METADATA_TYPES)) ids.push('text');
  ids.push('raw');
  return ids.map((id) => ({ id, ...forms[id] }));
}

const safe = (name: string) => name.replaceAll(/[<>:"/\\|?*]+/g, '_') || 'file';

/** The shape of each model as OBJ, read back from its GLB; stops after the one it is on when `stopped` says so. */
async function exportObj(
  root: string,
  entries: Entry[],
  folder: string,
  stopped: () => boolean,
  step: (done: number, name: string) => void,
): Promise<BatchReport> {
  const [{ loadGlb }, { OBJExporter }] = await Promise.all([
    import('./scene'),
    import('three/addons/exporters/OBJExporter.js'),
  ]);
  const report: BatchReport = { written: 0, skipped: 0, failed: [], stopped: false };
  const separator = folder.includes('\\') ? '\\' : '/';
  const taken = new Set<string>();
  for (const [index, entry] of entries.entries()) {
    if (stopped()) return { ...report, stopped: true };
    step(index, entry.name);
    if (!MODEL_TYPES.has(entry.typeName ?? '')) {
      report.skipped += 1;
      continue;
    }
    try {
      const model = await loadGlb(await modelPreview(root, entry.path), []);
      model.scene.updateMatrixWorld(true);
      // Two models of one name do not write over each other.
      let name = safe(entry.name);
      for (let copy = 2; taken.has(name.toLowerCase()); copy += 1) name = `${safe(entry.name)}_${copy}`;
      taken.add(name.toLowerCase());
      await saveExport(`${folder}${separator}${name}.obj`, new OBJExporter().parse(model.scene));
      report.written += 1;
    } catch (error) {
      report.failed.push(`${entry.name}: ${String(error)}`);
    }
  }
  return report;
}

/** Writes `entries` into `folder` as `form`. */
export function exportEntries(
  root: string,
  entries: Entry[],
  form: ExportForm,
  folder: string,
  stopped: () => boolean,
  step: (done: number, name: string) => void,
): Promise<BatchReport> {
  return form === 'obj' ? exportObj(root, entries, folder, stopped, step) : exportBatch(root, entries, form, folder);
}
