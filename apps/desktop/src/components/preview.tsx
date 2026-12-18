import { Ellipsis, type LucideIcon, Maximize2, Minimize2, PanelRight, Star, X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import type { MenuItem } from '../lib/entryMenu';
import type { ModelStats } from '../lib/scene';
import { ContextMenu } from './ContextMenu';
import { CopyButton, Name } from './copy';
import { Skeleton, SkeletonLines, StageSkeleton } from './skeleton';
import { ModelThumb, Stage } from './Stage';
import { Button, GroupTitle, IconButton } from './ui';
import { useMedia } from './useMedia';

/** Whether the pane is shown in a window too narrow for it: one answer for every page. */
let keptOpen = false;

/**
 * The thing picked, on the right of every page: how it looks, what it is, its details, and the one thing to do with
 * it. A narrow window hides the pane behind a button.
 */
export function PreviewPane({
  title,
  note,
  stage,
  full = false,
  onOpen,
  favourite,
  menu,
  action,
  children,
}: {
  title: string;
  /** What it is, in plain words. */
  note?: ReactNode;
  /** The picture, model or text at the top; left out when the same thing already fills the page. */
  stage?: ReactNode;
  /** The thing picked fills the page: the button leads back instead. */
  full?: boolean;
  onOpen?: (() => void) | null;
  favourite?: { on: boolean; toggle: () => void } | null;
  /** More to do with it, behind the three dots. */
  menu?: MenuItem[];
  /** The lime button: the one thing most people came for. */
  action?: { label: string; icon: LucideIcon; run: () => void; disabled?: boolean } | null;
  children?: ReactNode;
}) {
  const narrow = useMedia('(max-width: 1179px)');
  const [open, setOpen] = useState(keptOpen);
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const show = (next: boolean) => {
    keptOpen = next;
    setOpen(next);
  };

  if (narrow && !open) {
    return (
      <div className="flex w-12 shrink-0 justify-center border-l border-line pt-3.5">
        <IconButton icon={PanelRight} label={`Show details of ${title}`} onClick={() => show(true)} />
      </div>
    );
  }
  return (
    <aside
      aria-label={`Details of ${title}`}
      className={`flex shrink-0 flex-col border-line ${
        narrow
          ? 'absolute inset-y-0 right-0 z-30 w-[352px] border-l bg-solid'
          : 'w-[352px] border-l max-[1279px]:w-[304px]'
      }`}
    >
      <div className="min-h-0 flex-1 scroll-y [scrollbar-gutter:auto] pt-3.5 pl-3.5">
        <div className="pr-3.5">
          {stage && !full && <div className="mb-4">{stage}</div>}
          <header className="flex items-start gap-1">
            <div className="min-w-0 flex-1 pt-0.5">
              <h2 className="text-title font-semibold break-words select-text">
                <Name>{title}</Name>
              </h2>
              {note && <p className="mt-0.5 text-muted">{note}</p>}
            </div>
            {favourite && (
              <button
                type="button"
                aria-pressed={favourite.on}
                aria-label={favourite.on ? 'Remove from favourites' : 'Add to favourites'}
                title={favourite.on ? 'Remove from favourites' : 'Add to favourites'}
                onClick={favourite.toggle}
                className="pk-ib"
              >
                <Star size={17} className={favourite.on ? 'fill-pink text-pink' : ''} aria-hidden />
              </button>
            )}
            {onOpen && (
              <IconButton
                icon={full ? Minimize2 : Maximize2}
                label={full ? 'Back to the list' : 'Open in full view'}
                size={17}
                onClick={onOpen}
              />
            )}
            {menu && menu.length > 0 && (
              <IconButton
                icon={Ellipsis}
                label="More"
                onClick={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  setMenuAt({ x: box.right - 240, y: box.bottom + 4 });
                }}
              />
            )}
            {narrow && <IconButton icon={X} label="Hide details" onClick={() => show(false)} />}
          </header>
          <div className="pt-3.5 pb-4">{children}</div>
        </div>
      </div>
      {action && (
        <div className="p-3.5 pt-2">
          <Button
            look="main"
            size="big"
            icon={action.icon}
            disabled={action.disabled}
            onClick={action.run}
            className="w-full"
          >
            {action.label}
          </Button>
        </div>
      )}
      {menuAt && menu && <ContextMenu menu={{ ...menuAt, items: menu }} onClose={() => setMenuAt(null)} />}
    </aside>
  );
}

/** A part of the pane under its own small heading. */
export function PreviewSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="pt-4">
      {title && <GroupTitle className="pb-2">{title}</GroupTitle>}
      {children}
    </section>
  );
}

/** A value still loading: its row keeps its place, with a placeholder, so the pane does not grow when it arrives. */
export const PENDING = Symbol('pending');

export type PropertyRow = [label: string, value: ReactNode | typeof PENDING, mono?: boolean];

/** Label and value rows; a row whose value is missing is left out, one still {@link PENDING} keeps its place. */
export function Properties({ rows }: { rows: PropertyRow[] }) {
  return (
    <dl className="border-t border-line">
      {rows
        .filter(([, value]) => value !== null && value !== undefined && value !== '')
        .map(([label, value, mono]) => (
          <div key={label} className="group relative flex min-h-9 items-center gap-4 border-b border-line py-1.5">
            <dt className="shrink-0 text-muted">{label}</dt>
            {value === PENDING ? (
              <dd className="flex flex-1 justify-end">
                <Skeleton className="h-3 w-1/2" />
              </dd>
            ) : (
              <dd className="min-w-0 flex-1 text-right numbers">
                <span
                  className={`block truncate select-text ${mono ? 'font-mono text-code' : ''}`}
                  title={typeof value === 'string' || typeof value === 'number' ? String(value) : undefined}
                >
                  {typeof value === 'number' ? value.toLocaleString('en-US') : (value as ReactNode)}
                </span>
                {(typeof value === 'string' || typeof value === 'number') && (
                  <span className="absolute top-1/2 right-0 -translate-y-1/2 rounded-tick bg-solid opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                    <CopyButton text={String(value)} label={`Copy ${label.toLowerCase()}`} />
                  </span>
                )}
              </dd>
            )}
          </div>
        ))}
    </dl>
  );
}

/** The first lines of a text, in the place of a picture. */
export function TextSnippet({ text, lines = 60 }: { text: string; lines?: number }) {
  return (
    <Stage className="h-[304px]">
      <pre className="h-full overflow-auto p-3.5 font-mono text-status leading-[1.7] whitespace-pre select-text">
        {text.split('\n').slice(0, lines).join('\n')}
      </pre>
    </Stage>
  );
}

/** The space a {@link TextSnippet} takes, while its text loads. */
export function TextSnippetSkeleton() {
  return (
    <Stage className="h-[304px] p-4">
      <SkeletonLines count={13} />
    </Stage>
  );
}

/** A picture on squares that show where it is see-through. */
export function PicturePreview({ url, label }: { url: string | null; label: string }) {
  return (
    <Stage className="checkerboard grid aspect-[323/304] place-items-center">
      {url ? (
        <img src={url} alt={label} className="absolute inset-0 size-full object-contain p-3" />
      ) : (
        <StageSkeleton label="Reading the picture…" />
      )}
    </Stage>
  );
}

/** An icon in place of a picture, for what has none to show. */
export function IconStage({ icon: Icon, tone, label }: { icon: LucideIcon; tone: string; label?: string }) {
  return (
    <Stage className="grid h-[180px] place-items-center">
      <span className="flex flex-col items-center gap-3 px-6 text-center text-small text-muted">
        <Icon size={44} strokeWidth={1.3} className={tone} aria-hidden />
        {label}
      </span>
    </Stage>
  );
}

/** Why the preview has nothing to show, where the preview would be. */
export function StageProblem({ error }: { error: string }) {
  return (
    <Stage className="grid aspect-[323/304] place-items-center">
      <p role="alert" className="max-h-full overflow-auto px-6 text-center text-small text-danger select-text">
        {error}
      </p>
    </Stage>
  );
}

/** What a pane is loading: a value, its error, or nothing yet. */
export type Loaded<T> =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'ready'; value: T }
  | { state: 'failed'; error: string };

/**
 * Loads `load()` once the selection settles (`delay` ms: walking a list with the arrow keys does not load every
 * row) and again when `key` changes. Null `load` means nothing to load.
 */
export function useSettled<T>(key: string, load: (() => Promise<T>) | null, delay = 250): Loaded<T> {
  const [loaded, setLoaded] = useState<Loaded<T>>({ state: 'idle' });
  const latest = useRef(load);
  latest.current = load;
  const enabled = load !== null;

  useEffect(() => {
    const run = latest.current;
    if (!run) {
      setLoaded({ state: 'idle' });
      return;
    }
    let current = true;
    setLoaded({ state: 'loading' });
    const timer = setTimeout(() => {
      run().then(
        (value) => current && setLoaded({ state: 'ready', value }),
        (error: unknown) => current && setLoaded({ state: 'failed', error: String(error) }),
      );
    }, delay);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [key, enabled, delay]);

  return loaded;
}

/**
 * Shows a {@link Loaded} model: the turning thumbnail, or its placeholder while the first one is exported. While the
 * next one is exported, the previous one stays under `waiting`.
 */
export function ModelPreview({
  loaded,
  waiting,
  onStats,
}: {
  loaded: Loaded<string>;
  waiting: string;
  onStats?: (stats: ModelStats | null) => void;
}) {
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => {
    if (loaded.state === 'ready') setLast(loaded.value);
  }, [loaded]);

  if (loaded.state === 'failed') return <StageProblem error={loaded.error} />;
  const path = loaded.state === 'ready' ? loaded.value : last;
  if (path) {
    return <ModelThumb path={path} busy={loaded.state === 'loading' ? waiting : null} onStats={onStats} />;
  }
  if (loaded.state === 'idle') return null;
  return (
    <Stage className="aspect-[323/304]">
      <StageSkeleton label={waiting} />
    </Stage>
  );
}
