import { save } from '@tauri-apps/plugin-dialog';

import { saveExport } from './catalog';

type Cell = string | number | null;

function cell(value: Cell): string {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Asks where to save a table, and writes it as CSV, which every spreadsheet opens; null when the user gave up. */
export async function saveTable(name: string, header: string[], rows: Cell[][]): Promise<string | null> {
  const path = await save({
    title: 'Save the table',
    defaultPath: `${name}.csv`,
    filters: [{ name: 'CSV', extensions: ['csv'] }],
  });
  if (!path) return null;
  await saveExport(path, `${[header, ...rows].map((row) => row.map(cell).join(',')).join('\n')}\n`);
  return path;
}
