import { Focus, Grid3x3, Layers, type LucideIcon } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { isAssembly, type ModelStats, type RenderMode, type Side } from '../lib/scene';
import { AnimationBar } from './AnimationBar';
import { CaptureButtons } from './CaptureButtons';
import { ErrorPanel } from './ErrorPanel';
import { MaterialsPanel } from './MaterialsPanel';
import type { PropertyRow } from './preview';
import { BusyOverlay, StageSkeleton } from './skeleton';
import { Stage, TurnSlider } from './Stage';
import { IconButton, Segmented, type SegmentOption, ToggleIcon } from './ui';
import { useBufferedScene } from './useBufferedScene';

const sides: [Side, string][] = [
  ['front', 'Front'],
  ['three-quarter', 'Corner'],
  ['side', 'Side'],
  ['back', 'Back'],
];

const modes: SegmentOption<RenderMode>[] = [
  { id: 'lit', label: 'Textured', hint: 'With its pictures and lights, as it is meant to look' },
  { id: 'unlit', label: 'Flat', hint: 'Its pictures without any light: the raw colours' },
  { id: 'clay', label: 'Clay', hint: 'Only its shape, in one colour' },
  { id: 'normals', label: 'Normals', hint: 'Which way each surface faces, as colours: shows flipped or broken faces' },
  { id: 'wireframe', label: 'Wires', hint: 'The edges of its triangles: how detailed it is' },
];

/** What the 3D view found out about the model, as rows for the details beside it. */
export function modelRows(stats: ModelStats | null): PropertyRow[] {
  if (!stats) return [];
  const [width, height, depth] = stats.size;
  return [
    // A stand-in's square is not the model: its bones are.
    ['Polygons', stats.standIn ? null : stats.triangles],
    ['Bones', stats.bones > 0 ? stats.bones : null],
    ['Parts', stats.standIn ? null : stats.meshes],
    [
      'Textures',
      stats.missingTextures.length ? `${stats.textures}, ${stats.missingTextures.length} missing` : stats.textures,
    ],
    ['Size', `${width.toFixed(2)} × ${depth.toFixed(2)} × ${height.toFixed(2)} m`],
  ];
}

/** A panel the view offers beside its own (only one is open at a time): its button, and what it shows. */
export type ViewPanel = {
  id: string;
  icon: LucideIcon;
  label: string;
  render: (close: () => void) => ReactNode;
};

/**
 * A model in full view, to look at from everywhere. A new `path` loads under the model on screen, which stays until
 * the new one fades in. `busy` says the caller is preparing one (an assembly), shown the same way; `banner` reports a
 * problem without losing the model on screen; `error` is why there is no first one.
 */
export function ModelView({
  path,
  title,
  tools,
  busy = null,
  banner = null,
  error: problem = null,
  animation = null,
  person = false,
  panels = [],
  onStats,
}: {
  /** Null while the first one is prepared. */
  path: string | null;
  title: string;
  /** More buttons among the view's own. */
  tools?: ReactNode;
  busy?: string | null;
  banner?: string | null;
  error?: string | null;
  /** Looks at the next model from where this one is looked at, and offers the sides of a person. */
  person?: boolean;
  /** A GLB whose animations play on this model (a clip exported on its own): switching clips keeps the model. */
  animation?: string | null;
  /** More panels, opened by their buttons among the view's own. */
  panels?: ViewPanel[];
  onStats?: (stats: ModelStats | null) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<RenderMode>('lit');
  const [grid, setGrid] = useState(false);
  /** The panel open: `surfaces`, or one of `panels`. */
  const [open, setOpen] = useState<string | null>(null);
  const surfaces = open === 'surfaces';
  const extra = panels.find((panel) => panel.id === open);
  /** Several models placed together (a weapon from its parts): no single GLB to report on. */
  const assembly = path !== null && isAssembly(path);

  const { handle, stats, error, loading } = useBufferedScene(stage, path, { mode, keepView: person, grid });
  // The clip's animations, loaded onto the model on screen; null: the model's own.
  const [clips, setClips] = useState<{ name: string; duration: number }[] | null>(null);
  const [clipLoading, setClipLoading] = useState(false);
  const [clipError, setClipError] = useState<string | null>(null);
  useEffect(() => {
    setClips(null);
    setClipError(null);
    if (!handle || !animation) return;
    let current = true;
    setClipLoading(true);
    handle.loadAnimations(animation).then(
      (list) => {
        if (!current) return;
        setClips(list);
        setClipLoading(false);
      },
      (failure: unknown) => {
        if (!current) return;
        setClipError(`This animation cannot be loaded: ${String(failure)}`);
        setClipLoading(false);
      },
    );
    return () => {
      current = false;
    };
  }, [handle, animation]);
  const animations = clips ?? stats?.animations ?? [];

  const report = useRef(onStats);
  report.current = onStats;
  useEffect(() => report.current?.(stats), [stats]);

  const failure = problem ?? error;
  const notice = banner ?? error ?? clipError;
  return (
    <main aria-label={title} className="flex min-w-0 flex-1 flex-col p-3.5">
      <Stage stage={stage} className="flex min-h-0 flex-1 flex-col">
        {!stats && !failure && <StageSkeleton label={busy ?? 'Loading the model…'} />}
        {stats && (loading || busy || clipLoading) && (
          <BusyOverlay label={busy ?? (clipLoading ? 'Loading the animation…' : 'Loading the model…')} />
        )}
        {!stats && failure && (
          <div className="absolute inset-0 flex">
            <ErrorPanel title="This model cannot be shown" error={failure} />
          </div>
        )}
        {stats?.standIn && !notice && (
          <p className="absolute top-3.5 left-4 z-10 text-status text-muted">
            {stats.bones} bones · its own mesh is only a placeholder
          </p>
        )}
        {stats && notice && (
          <p role="alert" className="pk-pop absolute top-3 left-3 z-20 max-w-[70%] px-4 py-2.5 text-small text-danger">
            {notice}
          </p>
        )}
        <div className="absolute top-2.5 right-2.5 z-10 flex gap-0.5">
          {tools}
          {stats && (
            <>
              {panels.map((panel) => (
                <ToggleIcon
                  key={panel.id}
                  icon={panel.icon}
                  label={panel.label}
                  on={open === panel.id}
                  onClick={() => setOpen(open === panel.id ? null : panel.id)}
                />
              ))}
              <IconButton icon={Focus} label="Show the whole model" onClick={() => handle?.frame()} />
              <ToggleIcon
                icon={Grid3x3}
                label="Ground grid"
                on={grid}
                onClick={() => {
                  setGrid(!grid);
                  handle?.setGrid(!grid);
                }}
              />
              <ToggleIcon
                icon={Layers}
                label="Surfaces and their textures"
                on={surfaces}
                onClick={() => setOpen(surfaces ? null : 'surfaces')}
              />
              <CaptureButtons view={() => handle?.capturable ?? null} name={title} />
            </>
          )}
        </div>
        {surfaces && stats && (
          <MaterialsPanel glb={assembly ? null : path} handle={handle} onClose={() => setOpen(null)} />
        )}
        {stats && extra?.render(() => setOpen(null))}
        {stats && (
          <div className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-4">
            {!stats.standIn && (
              <Segmented
                label="Look"
                options={modes}
                value={mode}
                onChange={(next) => {
                  setMode(next);
                  handle?.setMode(next);
                }}
              />
            )}
            {person && (
              <div role="group" aria-label="Look from" className="pk-seg">
                {sides.map(([side, label]) => (
                  <button key={side} type="button" onClick={() => handle?.lookFrom(side)} className="text-muted">
                    {label}
                  </button>
                ))}
              </div>
            )}
            <TurnSlider handle={handle} className="mr-2 flex-1" />
          </div>
        )}
      </Stage>
      {stats && handle && animations.length > 0 && <AnimationBar handle={handle} animations={animations} />}
    </main>
  );
}
