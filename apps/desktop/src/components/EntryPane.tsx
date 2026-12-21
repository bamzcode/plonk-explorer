import { ChevronRight, Download, FolderOpen, FolderSearch } from 'lucide-react';
import { useEffect, useState } from 'react';

import { reveal } from '../lib/actions';
import { kindOf } from '../lib/describe';
import { fileImage, filePreview, resourceImage } from '../lib/document';
import { isEdited } from '../lib/edits';
import type { MenuItem } from '../lib/entryMenu';
import { formatOffset, formatSize } from '../lib/format';
import type { Entry } from '../lib/fs';
import { formatHash, joaat } from '../lib/hash';
import { archiveOf } from '../lib/index';
import { fileKey } from '../lib/labels';
import { modelPreview } from '../lib/model';
import { fileManager } from '../lib/platform';
import { metadataPreview, resourceInfo, textPreview, texturePreview } from '../lib/resource';
import type { ModelStats } from '../lib/scene';
import {
  describeWhere,
  isList,
  isMovie,
  isViewable,
  METADATA_TYPES,
  MODEL_TYPES,
  TEXT_TYPES,
  TEXTURE_TYPES,
} from '../lib/types';
import { iconOf } from './EntryIcon';
import { LabelLine } from './LabelDialog';
import { modelRows } from './ModelView';
import { MovieDetails } from './MoviePreview';
import {
  IconStage,
  ModelPreview,
  PENDING,
  PicturePreview,
  PreviewPane,
  PreviewSection,
  Properties,
  type PropertyRow,
  StageProblem,
  TextSnippet,
  TextSnippetSkeleton,
  useSettled,
} from './preview';
import { EditedDot } from './ui';
import { useEdits, useOwnText } from './useEdits';
import { useLabels } from './useLabels';

/** Revokes an object URL once it is replaced or the pane goes. */
function useObjectUrl(url: string | null) {
  useEffect(
    () => () => {
      if (url !== null) URL.revokeObjectURL(url);
    },
    [url],
  );
}

type PaneProps = {
  root: string;
  entry: Entry;
  /** The entry fills the page beside: no picture here, and what its 3D view found out. */
  full: boolean;
  stats: ModelStats | null;
  onOpen: () => void;
  onExport: () => void;
  favourite: { on: boolean; toggle: () => void };
  menu: MenuItem[];
  /** Gives it a nickname and tags. */
  onLabel: () => void;
};

/** The details of the file, folder or archive picked. */
export function EntryPane(props: PaneProps) {
  const { root, entry, full, onOpen, onExport, favourite, menu, onLabel } = props;
  const edits = useEdits();
  const label = useLabels().files[fileKey(root, entry)];
  const change = edits.changes.get(entry.path);
  const isResource = entry.kind === 'resource';
  const type = entry.typeName ?? '';
  const [stats, setStats] = useState<ModelStats | null>(null);
  useEffect(() => setStats(null), [entry.path]);
  const model = full ? props.stats : stats;

  const list = isList(entry);
  const { icon, tone } = iconOf(entry);
  // Loading inflates the whole resource (models run to tens of MB): it waits for the selection to settle.
  const details = useSettled(entry.path, isResource ? () => resourceInfo(root, entry.path) : null, 150);
  const info = details.state === 'ready' ? details.value : null;

  let action: { label: string; icon: typeof Download; run: () => void };
  if (list) action = { label: 'Open', icon: FolderOpen, run: onOpen };
  else if (isResource) action = { label: 'Export', icon: Download, run: onExport };
  else action = { label: `Show in ${fileManager}`, icon: FolderSearch, run: () => void reveal(entry.path) };

  // Rows waiting for the details keep their place; a failure drops them.
  function later<T>(value: T): T | null | typeof PENDING {
    if (!isResource || details.state === 'failed') return null;
    return info ? value : PENDING;
  }
  const inside = isResource
    ? (entry.location ?? archiveOf(entry.path).split(/[\\/]/).at(-1))
    : entry.path.split(/[\\/]/).at(-2);
  const named = !entry.name.startsWith('0x');
  const rows: PropertyRow[] = [
    ['Type', kindOf(entry).label],
    ['Size', entry.kind === 'folder' ? null : formatSize(entry.size)],
    ['Items', entry.kind === 'folder' ? entry.items : null],
    ...modelRows(model).filter(([label]) => label === 'Polygons' || label === 'Bones' || label === 'Textures'),
    ['Dimensions', model ? (modelRows(model).at(-1)?.[1] ?? null) : null],
    ['Textures', TEXTURE_TYPES.has(type) ? later(info?.textures.length) : null],
    ['Inside', inside],
  ];

  let edited: string | null = null;
  if (change) edited = change.content.kind === 'file' ? 'Replaced, not saved yet' : 'Edited, not saved yet';
  else if (isEdited(edits, entry)) edited = 'Edited, saved to your mods folder';

  return (
    <PreviewPane
      title={label?.nickname ?? entry.name}
      note={
        edited ? (
          <span className="flex items-center gap-2">
            <EditedDot label={edited} />
            {edited}
          </span>
        ) : (
          describeWhere(entry)
        )
      }
      full={full}
      onOpen={isViewable(entry) ? onOpen : null}
      favourite={favourite}
      menu={menu}
      action={action}
      stage={full ? undefined : <EntryStage root={root} entry={entry} icon={icon} tone={tone} onStats={setStats} />}
    >
      <div className="pb-3">
        <LabelLine label={label} name={entry.name} onEdit={onLabel} />
      </div>
      {isMovie(entry) ? <MovieDetails root={root} entry={entry} rows={rows} /> : <Properties rows={rows} />}
      {entry.kind === 'archive' && (
        <p className="pt-3 text-small text-muted">The first time it opens, it is read from end to end.</p>
      )}
      {details.state === 'failed' && <p className="pt-3 text-small text-danger select-text">{details.error}</p>}
      {isResource && (
        <Technical>
          <Properties
            rows={[
              ['Exact type', entry.typeName],
              ['Offset', entry.offset === undefined ? null : formatOffset(entry.offset), true],
              ['Hash', named ? formatHash(joaat(entry.name)) : null, true],
              ['Packed size', later(info && formatSize(info.compressedSize))],
              ['Streams', later(info?.streams)],
              ['Sub type', later(info?.subType), true],
              ['Tag', later(info?.resourceType), true],
            ]}
          />
        </Technical>
      )}
      {full && info && info.textures.length > 0 && !TEXTURE_TYPES.has(type) && (
        <PreviewSection title={`${info.textures.length} textures in this file`}>
          <ul className="flex flex-col gap-1.5 text-small">
            {info.textures.map((texture) => (
              <li key={texture.index} className="flex gap-3">
                <span className="min-w-0 flex-1 truncate select-text" title={texture.name}>
                  {texture.name || `Texture ${texture.index + 1}`}
                </span>
                <span className="shrink-0 text-muted numbers">
                  {texture.width} × {texture.height}
                </span>
              </li>
            ))}
          </ul>
        </PreviewSection>
      )}
    </PreviewPane>
  );
}

const technicalKey = 'plonk.technical';

/** Details for those who need them, folded for those who do not; it stays the way it was left. */
export function Technical({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(() => localStorage.getItem(technicalKey) === 'open');
  return (
    <section className="pt-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          localStorage.setItem(technicalKey, open ? 'closed' : 'open');
        }}
        className="-ml-2 flex h-8 items-center gap-1.5 rounded-row px-2 text-small font-medium text-muted hover:bg-hover"
      >
        <ChevronRight size={14} className={open ? 'rotate-90' : ''} aria-hidden />
        Technical details
      </button>
      {open && <div className="pt-1">{children}</div>}
    </section>
  );
}

/** How the entry picked looks: its model, textures, picture or first lines; its icon when it has none of them. */
function EntryStage({
  root,
  entry,
  icon,
  tone,
  onStats,
}: {
  root: string;
  entry: Entry;
  icon: ReturnType<typeof iconOf>['icon'];
  tone: string;
  onStats: (stats: ModelStats | null) => void;
}) {
  const type = entry.typeName ?? '';
  const isModel = MODEL_TYPES.has(type);
  const model = useSettled(entry.path, isModel ? () => modelPreview(root, entry.path) : null, 400);
  if (isModel) return <ModelPreview loaded={model} waiting="Getting the model ready…" onStats={onStats} />;
  if (TEXTURE_TYPES.has(type) || type === 'PNG Image') return <PictureStage root={root} entry={entry} />;
  if (entry.kind === 'file' && !isMovie(entry)) {
    return <FileStage key={entry.path} root={root} entry={entry} icon={icon} tone={tone} />;
  }
  if (TEXT_TYPES.has(type) || METADATA_TYPES.has(type)) return <WordsStage root={root} entry={entry} />;
  return <IconStage icon={icon} tone={tone} />;
}

function PictureStage({ root, entry }: { root: string; entry: Entry }) {
  const load = () =>
    entry.typeName === 'PNG Image' ? resourceImage(root, entry.path) : texturePreview(root, entry.path, 0);
  const picture = useSettled(entry.path, load, 200);
  const url = picture.state === 'ready' ? picture.value : null;
  useObjectUrl(url);
  if (picture.state === 'failed') return <StageProblem error={picture.error} />;
  return <PicturePreview url={url} label={entry.name} />;
}

function WordsStage({ root, entry }: { root: string; entry: Entry }) {
  const mine = useOwnText(entry);
  const read = TEXT_TYPES.has(entry.typeName ?? '') ? textPreview : metadataPreview;
  const text = useSettled(entry.path, () => read(root, entry.path));
  if (mine !== null) return <TextSnippet text={mine} />;
  if (text.state === 'ready') return <TextSnippet text={text.value.text} />;
  if (text.state === 'failed') return <StageProblem error={text.error} />;
  return <TextSnippetSkeleton />;
}

function FileStage({
  root,
  entry,
  icon,
  tone,
}: {
  root: string;
  entry: Entry;
  icon: ReturnType<typeof iconOf>['icon'];
  tone: string;
}) {
  const mine = useOwnText(entry);
  const preview = useSettled(entry.path, () => filePreview(root, entry.path), 150);
  const mime = preview.state === 'ready' && preview.value.kind === 'image' ? preview.value.mime : null;
  const image = useSettled(`${entry.path}:${mime ?? ''}`, mime ? () => fileImage(root, entry.path, mime) : null, 0);
  const url = image.state === 'ready' ? image.value : null;
  useObjectUrl(url);
  if (mine !== null) return <TextSnippet text={mine} />;
  if (preview.state === 'failed') return <StageProblem error={preview.error} />;
  if (image.state === 'failed') return <StageProblem error={image.error} />;
  if (mime) return <PicturePreview url={url} label={entry.name} />;
  if (preview.state === 'ready' && preview.value.kind === 'text') return <TextSnippet text={preview.value.text} />;
  if (preview.state === 'ready') return <IconStage icon={icon} tone={tone} />;
  return <TextSnippetSkeleton />;
}
