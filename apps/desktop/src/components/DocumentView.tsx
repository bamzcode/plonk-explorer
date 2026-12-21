import { Binary, Boxes, Footprints, Maximize2, Minimize2, WandSparkles, WrapText } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { characterPreview, linkedParts } from '../lib/characters';
import { fileImage, filePreview, resourceImage } from '../lib/document';
import { changeText, isEdited, readEdit } from '../lib/edits';
import type { Entry } from '../lib/fs';
import { modelClip, modelPreview } from '../lib/model';
import { modFileName } from '../lib/modName';
import { canPrettify, languageOf, prettify } from '../lib/prettify';
import { metadataPreview, objectPreview, textPreview } from '../lib/resource';
import type { ModelStats } from '../lib/scene';
import { toastProblem } from '../lib/toast';
import { METADATA_TYPES, MODEL_TYPES, OBJECT_TYPE, TEXT_TYPES, TEXTURE_TYPES, whyNotEditable } from '../lib/types';
import { CodeView } from './CodeView';
import { ErrorPanel } from './ErrorPanel';
import { HexView } from './HexView';
import { ModelView, type ViewPanel } from './ModelView';
import { useSettled } from './preview';
import { CodeSkeleton } from './skeleton';
import { Stage } from './Stage';
import { TextureView } from './TextureView';
import { EditedDot, Segmented, ToggleIcon } from './ui';
import { useEdits } from './useEdits';
import { LinkedPartsPanel, MovesPanel } from './ViewerPanels';

type Content =
  | { type: 'text'; text: string; truncated: boolean }
  | { type: 'image'; url: string }
  | { type: 'model'; path: string; note: string | null }
  | { type: 'textures' }
  | { type: 'bytes' };

type Loaded = { state: 'loading' } | { state: 'ready'; content: Content } | { state: 'failed'; error: string };

async function load(root: string, entry: Entry): Promise<Content> {
  if (entry.kind === 'resource') {
    const type = entry.typeName ?? '';
    if (type === 'PNG Image') return { type: 'image', url: await resourceImage(root, entry.path) };
    if (MODEL_TYPES.has(type)) return { type: 'model', path: await modelPreview(root, entry.path), note: null };
    if (TEXTURE_TYPES.has(type)) return { type: 'textures' };
    if (METADATA_TYPES.has(type)) return { type: 'text', ...(await metadataPreview(root, entry.path)) };
    if (type === OBJECT_TYPE) {
      const object = await objectPreview(root, entry.path);
      return object ? { type: 'model', path: object.glb, note: object.kind } : { type: 'bytes' };
    }
    if (!TEXT_TYPES.has(type)) return { type: 'bytes' };
    return { type: 'text', ...(await textPreview(root, entry.path)) };
  }
  const preview = await filePreview(root, entry.path);
  if (preview.kind === 'text') return { type: 'text', text: preview.text, truncated: preview.truncated };
  if (preview.kind === 'image') return { type: 'image', url: await fileImage(root, entry.path, preview.mime) };
  return { type: 'bytes' };
}

/**
 * A file in full view: text in an editor, pictures on squares, models in 3D, and the bytes of anything. With edit mode
 * on, text can be typed in.
 */
export function DocumentView({
  root,
  entry,
  editing,
  onStats,
}: {
  root: string;
  entry: Entry;
  /** Edit mode is on. */
  editing: boolean;
  onStats?: (stats: ModelStats | null) => void;
}) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [wrap, setWrap] = useState(false);
  const [pretty, setPretty] = useState(false);
  const [actualSize, setActualSize] = useState(false);
  /** The bytes in place of what they mean. */
  const [raw, setRaw] = useState(false);
  /** The game's own text in place of the edit saved before. */
  const [own, setOwn] = useState(false);
  const edits = useEdits();
  const change = edits.changes.get(entry.path);
  const edited = isEdited(edits, entry);

  useEffect(() => {
    let current = true;
    let url: string | null = null;
    setLoaded({ state: 'loading' });
    setPretty(false);
    setRaw(false);
    setOwn(false);
    load(root, entry).then(
      (content) => {
        if (content.type === 'image') url = content.url;
        if (current) setLoaded({ state: 'ready', content });
        else if (url) URL.revokeObjectURL(url);
      },
      (error: unknown) => current && setLoaded({ state: 'failed', error: String(error) }),
    );
    return () => {
      current = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [root, entry.path, attempt]);

  const content = loaded.state === 'ready' ? loaded.content : null;
  const text = content?.type === 'text' ? content : null;
  const language = useMemo(() => (text ? languageOf(entry.name, text.text) : 'plaintext'), [text, entry.name]);
  useEffect(() => {
    if (text && edited) readEdit(entry).catch(toastProblem);
  }, [text, edited, entry]);
  const kept = text && edited ? edits.texts.get(entry.path) : null;
  /** The edit saved before, when it is not what the game has. */
  const mine = typeof kept === 'string' && kept !== text?.text ? kept : null;
  const base = mine !== null && !own ? mine : (text?.text ?? '');
  const refusal = text ? whyNotEditable(entry, text.text, text.truncated) : null;
  // Nothing is typed before it is known whether there is an edit to go on with.
  const canEdit = editing && text !== null && refusal === null && kept !== undefined && !(own && mine !== null);
  const typed = change?.content.kind === 'text' ? change.content.text : null;
  const shown = useMemo(() => {
    if (!text) return '';
    if (typed !== null && !(own && mine !== null)) return typed;
    if (!pretty || canEdit) return base;
    try {
      return prettify(base, language);
    } catch {
      return base;
    }
  }, [text, base, pretty, language, typed, canEdit, own, mine]);

  const bytesButton = <ToggleIcon icon={Binary} label="View its bytes" on={raw} onClick={() => setRaw(!raw)} />;
  if (raw || content?.type === 'bytes') {
    return (
      <main aria-label={entry.name} className="flex min-w-0 flex-1 p-3.5">
        <HexView root={root} path={entry.path} actions={content?.type === 'bytes' ? undefined : bytesButton} />
      </main>
    );
  }
  if (content?.type === 'model') {
    const title = content.note ? `${entry.name}, ${content.note}` : entry.name;
    if (content.note || entry.kind !== 'resource') {
      return <ModelView path={content.path} title={title} tools={bytesButton} onStats={onStats} />;
    }
    return (
      <FileModel
        key={entry.path}
        root={root}
        entry={entry}
        path={content.path}
        title={title}
        tools={bytesButton}
        onStats={onStats}
      />
    );
  }
  if (content?.type === 'textures') return <TextureView root={root} entry={entry} actions={bytesButton} />;

  function togglePretty() {
    if (!text) return;
    if (!pretty) {
      try {
        prettify(base, language);
      } catch (error) {
        toastProblem(`This cannot be laid out: ${String(error)}`);
        return;
      }
    }
    setPretty(!pretty);
  }

  return (
    <main aria-label={entry.name} className="flex min-w-0 flex-1 p-3.5">
      <Stage className={`flex min-w-0 flex-1 flex-col ${content?.type === 'image' ? 'checkerboard' : ''}`}>
        {loaded.state === 'loading' && (
          <div className="relative min-h-0 flex-1">
            <CodeSkeleton />
          </div>
        )}
        {loaded.state === 'failed' && (
          <ErrorPanel
            title="This cannot be shown"
            error={loaded.error}
            onRetry={() => setAttempt((count) => count + 1)}
          />
        )}
        {text && (
          <>
            <div className="flex h-[50px] shrink-0 items-center gap-3 border-b border-line pr-2 pl-4 text-small text-muted">
              {change && (
                <span className="flex items-center gap-2 text-text">
                  <EditedDot label="Not saved yet" /> Not saved yet
                </span>
              )}
              {mine !== null && (
                <Segmented
                  label="Which version"
                  options={[
                    { id: 'mine', label: 'Your version' },
                    { id: 'own', label: "The game's own" },
                  ]}
                  value={own ? 'own' : 'mine'}
                  onChange={(version) => setOwn(version === 'own')}
                />
              )}
              <span className="shrink-0 numbers">
                {shown.split('\n').length.toLocaleString('en-US')} lines
                {text.truncated && ', only the first 8 MB are shown'}
              </span>
              <span className="min-w-0 flex-1 truncate" title={refusal ?? undefined}>
                {editing && refusal}
              </span>
              <span className="flex gap-0.5 text-text">
                {canPrettify(language) && !canEdit && (
                  <ToggleIcon icon={WandSparkles} label="Lay it out to read" on={pretty} onClick={togglePretty} />
                )}
                <ToggleIcon icon={WrapText} label="Wrap long lines" on={wrap} onClick={() => setWrap(!wrap)} />
                {bytesButton}
              </span>
            </div>
            <CodeView
              value={shown}
              language={language}
              wrap={wrap}
              locked={
                refusal ?? (editing ? 'Go back to your version to change it.' : 'Turn on edit mode to change this.')
              }
              onEdit={
                canEdit
                  ? (next) => {
                      void modFileName(root, entry).then(
                        (fileName) => changeText(entry, fileName, next, base),
                        toastProblem,
                      );
                    }
                  : undefined
              }
            />
          </>
        )}
        {content?.type === 'image' && (
          <>
            <div className="absolute inset-0 overflow-auto">
              <div className={`grid min-h-full place-items-center p-6 ${actualSize ? '' : 'h-full'}`}>
                <img
                  src={content.url}
                  alt={entry.name}
                  className={actualSize ? 'max-w-none' : 'max-h-full max-w-full object-contain'}
                  style={{ imageRendering: actualSize ? 'pixelated' : 'auto' }}
                />
              </div>
            </div>
            <div className="pk-pop absolute top-2.5 right-2.5 flex gap-0.5 rounded-button! p-0.5 shadow-none!">
              {bytesButton}
              <ToggleIcon
                icon={actualSize ? Minimize2 : Maximize2}
                label={actualSize ? 'Fit in the view' : 'Actual size'}
                on={actualSize}
                onClick={() => setActualSize(!actualSize)}
              />
            </div>
          </>
        )}
      </Stage>
    </main>
  );
}

/**
 * A model file of an archive in 3D, with what goes with it: the parts named after the same character or animal (a
 * head's eyes and hair), put on with it, and for a moving model with bones, the game's moves played on them.
 */
/** The move played: on the character when there is one, else on the model's own bones. */
function wornMoveOrClip(
  wearer: string | null,
  worn: { state: string; value?: string },
  own: { state: string; value?: string },
): string | null {
  const playing = wearer ? worn : own;
  return playing.state === 'ready' ? (playing.value ?? null) : null;
}

function FileModel({
  root,
  entry,
  path,
  title,
  tools,
  onStats,
}: {
  root: string;
  entry: Entry;
  path: string;
  title: string;
  tools: ReactNode;
  onStats?: (stats: ModelStats | null) => void;
}) {
  const [stats, setStats] = useState<ModelStats | null>(null);
  const linked = useSettled(entry.path, () => linkedParts(root, entry.path), 300);
  const parts = linked.state === 'ready' ? linked.value : null;
  /** The linked parts on, by group. */
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const offsets = Object.values(chosen).sort((a, b) => a - b);
  const together = parts && offsets.length > 0 ? [...(parts.own === null ? [] : [parts.own]), ...offsets] : null;
  const assembled = useSettled(
    together ? together.join(',') : '',
    parts && together ? () => characterPreview(root, parts.character, together) : null,
    150,
  );

  const [move, setMove] = useState<{ dictionary: string; clip: string } | null>(null);
  const clip = useSettled(
    move ? `${move.dictionary}/${move.clip}` : '',
    move ? () => modelClip(root, entry.path, move.dictionary, move.clip) : null,
    0,
  );

  /** A character the moves are shown on instead of the bones, playing the move itself. */
  const [wearer, setWearer] = useState<string | null>(null);
  const worn = useSettled(wearer ?? '', wearer ? () => characterPreview(root, wearer, null) : null, 150);
  // The character is put together once; each move comes on its own, as its bones alone, and is played on it.
  const wornMove = useSettled(
    wearer && move ? `${wearer}|${move.dictionary}/${move.clip}` : '',
    wearer && move ? () => characterPreview(root, wearer, null, { ...move, skeletonOnly: true }) : null,
    0,
  );

  let shown = path;
  if (wearer && worn.state === 'ready') shown = worn.value;
  else if (!wearer && together && assembled.state === 'ready') shown = assembled.value;
  let busy: string | null = null;
  if (wearer && (worn.state === 'loading' || worn.state === 'idle')) busy = `Putting ${wearer} on it…`;
  else if (!wearer && together && (assembled.state === 'loading' || assembled.state === 'idle')) {
    busy = 'Putting the parts together…';
  }
  let banner: string | null = null;
  if (wearer && worn.state === 'failed') banner = `${wearer} cannot be shown: ${worn.error}`;
  else if (wearer && wornMove.state === 'failed') banner = `This move cannot be played on ${wearer}: ${wornMove.error}`;
  else if (!wearer && together && assembled.state === 'failed') {
    banner = `These parts cannot be put together: ${assembled.error}`;
  } else if (!wearer && clip.state === 'failed') banner = `This move cannot be played on it: ${clip.error}`;

  const panels: ViewPanel[] = [];
  if (parts) {
    panels.push({
      id: 'linked',
      icon: Boxes,
      label: 'Linked parts',
      render: (close) => <LinkedPartsPanel linked={parts} chosen={chosen} onChange={setChosen} onClose={close} />,
    });
  }
  if (entry.typeName === 'Fragment' && (stats?.bones ?? 0) > 0) {
    panels.push({
      id: 'moves',
      icon: Footprints,
      label: 'Moves',
      render: (close) => (
        <MovesPanel
          root={root}
          name={entry.name}
          playing={move}
          loading={wearer ? wornMove.state === 'loading' : clip.state === 'loading'}
          owner={parts?.character ?? null}
          wearer={wearer}
          onWearer={setWearer}
          onPlay={(dictionary, name) => setMove({ dictionary, clip: name })}
          onClose={close}
        />
      ),
    });
  }

  return (
    <ModelView
      path={shown}
      title={title}
      tools={tools}
      busy={busy}
      banner={banner}
      animation={wornMoveOrClip(wearer, wornMove, clip)}
      panels={panels}
      onStats={(next) => {
        // The file's own model is the one described; an assembly of its parts keeps its details.
        if (shown !== path) return;
        setStats(next);
        onStats?.(next);
      }}
    />
  );
}
