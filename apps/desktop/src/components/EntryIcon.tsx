import {
  Archive,
  AudioLines,
  Binary,
  Box,
  Boxes,
  CodeXml,
  Film,
  Folder,
  FolderOpen,
  Image,
  Images,
  type LucideIcon,
  PanelTop,
  TextAlignStart,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { type Family, kindOf } from '../lib/describe';
import type { Entry } from '../lib/fs';
import { pictureOf } from '../lib/types';

/** The kit's colours: what a file is can be told before its name is read. */
export const tones: Record<Family, string> = {
  folder: 'text-folder',
  archive: 'text-archive',
  model: 'text-model',
  texture: 'text-texture',
  audio: 'text-audio',
  video: 'text-audio',
  text: 'text-document',
  code: 'text-muted',
  data: 'text-muted',
};

const icons: Record<Family, LucideIcon> = {
  folder: Folder,
  archive: Archive,
  model: Box,
  texture: Image,
  audio: AudioLines,
  video: Film,
  text: TextAlignStart,
  code: CodeXml,
  data: Binary,
};

export function iconOf(entry: Entry): { icon: LucideIcon; tone: string } {
  const { family } = kindOf(entry);
  let icon = icons[family];
  if (entry.typeName === 'Drawable Dictionary') icon = Boxes;
  else if (entry.typeName === 'Texture Dictionary') icon = Images;
  else if (/\.(exe|dll)$/i.test(entry.name)) icon = PanelTop;
  return { icon, tone: tones[family] };
}

export function EntryIcon({ entry, open = false, size = 16 }: { entry: Entry; open?: boolean; size?: number }) {
  const { icon, tone } = iconOf(entry);
  const Icon = open && entry.kind === 'folder' ? FolderOpen : icon;
  return <Icon size={size} className={tone} aria-hidden />;
}

/** How long a row stays in view before its picture is drawn, milliseconds: drawing one means exporting the model. */
const DWELL = 450;

/** The square before a name in a list: a small picture of a model or a texture, the icon of what has none. */
export function EntryLead({ root, entry }: { root: string; entry: Entry }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    const of = pictureOf(entry);
    if (!of) return;
    let current = true;
    let stop: (() => void) | null = null;
    let timer = 0;
    void import('../lib/thumbs').then(({ drawnThumbnail, onThumbnail, thumbnail }) => {
      if (!current) return;
      const read = () => setUrl(drawnThumbnail(entry.path));
      read();
      stop = onThumbnail(entry.path, read);
      if (drawnThumbnail(entry.path)) return;
      timer = window.setTimeout(() => {
        // What cannot be drawn keeps its icon.
        thumbnail(root, entry.path, of, () => current).catch(() => undefined);
      }, DWELL);
    });
    return () => {
      current = false;
      stop?.();
      clearTimeout(timer);
    };
  }, [root, entry.path]);
  return (
    <span className={`grid size-7 shrink-0 place-items-center overflow-hidden rounded-mini ${url ? 'bg-stage' : ''}`}>
      {url ? <img src={url} alt="" className="size-full object-cover" /> : <EntryIcon entry={entry} size={18} />}
    </span>
  );
}
