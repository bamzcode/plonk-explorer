import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';

import type { ModelStats, RenderMode, SceneHandle } from '../lib/scene';
import { BusyOverlay, StageSkeleton } from './skeleton';
import { Segmented, type SegmentOption, Slider } from './ui';
import { useBufferedScene } from './useBufferedScene';

/** The ground a model, a texture or a document stands on. */
export function Stage({
  children,
  className = '',
  stage,
}: {
  children?: ReactNode;
  className?: string;
  /** Where the 3D view goes. */
  stage?: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className={`relative overflow-hidden rounded-sheet bg-stage ${className}`}>
      {stage && <div ref={stage} className="absolute inset-0" />}
      {children}
    </div>
  );
}

/** Turns the model under one's finger: follows it while it turns by itself. */
export function TurnSlider({ handle, className = '' }: { handle: SceneHandle | null; className?: string }) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!handle) return;
    const timer = setInterval(() => setTurn(Math.round(handle.turn())), 120);
    return () => clearInterval(timer);
  }, [handle]);
  return (
    <Slider
      label="Turn the model"
      value={turn}
      min={0}
      max={360}
      step={1}
      onChange={(value) => {
        setTurn(value);
        handle?.setTurn(value);
      }}
      className={className}
    />
  );
}

const looks: SegmentOption<RenderMode>[] = [
  { id: 'lit', label: 'Textured', hint: 'With its pictures and lights, as it is meant to look' },
  { id: 'clay', label: 'Clay', hint: 'Only its shape, in one colour' },
];

/** The model of the preview pane: it turns slowly, and can be turned by hand. */
export function ModelThumb({
  path,
  busy = null,
  onStats,
}: {
  path: string;
  busy?: string | null;
  onStats?: (stats: ModelStats | null) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<RenderMode>('lit');
  const { handle, stats, error, loading } = useBufferedScene(stage, path, { autoRotate: true, mode });
  const report = useRef(onStats);
  report.current = onStats;
  useEffect(() => report.current?.(stats), [stats]);

  return (
    <Stage stage={stage} className="aspect-[323/304]">
      {!stats && !error && <StageSkeleton label={busy ?? 'Loading the model…'} />}
      {stats && (loading || busy) && <BusyOverlay label={busy ?? 'Loading the model…'} />}
      {!stats && error && (
        <p className="absolute inset-0 grid place-items-center px-6 text-center text-small text-danger">{error}</p>
      )}
      {stats && (
        <div className="absolute inset-x-2.5 bottom-2 flex items-center gap-3">
          {!stats.standIn && (
            <Segmented
              label="Look"
              options={looks}
              value={mode}
              onChange={(next) => {
                setMode(next);
                handle?.setMode(next);
              }}
            />
          )}
          <TurnSlider handle={handle} className="flex-1" />
        </div>
      )}
    </Stage>
  );
}
