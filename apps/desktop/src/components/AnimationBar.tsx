import { Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { SceneHandle } from '../lib/scene';
import { IconButton, Select, Slider } from './ui';

const speeds = [0.25, 0.5, 1, 1.5, 2];

/** Plays the animations a model carries: pick one, play or pause, move through it, change the speed. */
export function AnimationBar({
  handle,
  animations,
}: {
  handle: SceneHandle;
  animations: { name: string; duration: number }[];
}) {
  // -1: standing still (nothing plays).
  const [clip, setClip] = useState(0);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const duration = animations[clip]?.duration ?? 0;

  // A new model starts on its first animation.
  useEffect(() => {
    setClip(0);
    setPaused(false);
    handle.setPaused(false);
    handle.play(0);
  }, [handle, animations]);

  // The time line follows the animation while it plays.
  useEffect(() => {
    if (paused || clip < 0) return;
    const timer = setInterval(() => setTime(handle.time() % Math.max(duration, 0.001)), 60);
    return () => clearInterval(timer);
  }, [handle, paused, clip, duration]);

  function choose(index: number) {
    setClip(index);
    setTime(0);
    handle.play(index < 0 ? null : index);
  }

  return (
    <div className="flex h-12 shrink-0 items-center gap-2 px-1">
      <IconButton
        icon={paused ? Play : Pause}
        label={paused ? 'Play' : 'Pause'}
        disabled={clip < 0}
        onClick={() => {
          handle.setPaused(!paused);
          setPaused(!paused);
        }}
      />
      <Slider
        label="Time"
        value={Math.min(time, duration)}
        min={0}
        max={Math.max(duration, 0.01)}
        step={0.01}
        onChange={(seconds) => {
          setTime(seconds);
          handle.seek(seconds);
        }}
        shown={`${time.toFixed(2)} of ${duration.toFixed(2)} s`}
        className="flex-1 px-2"
      />
      <Select
        label="Animation"
        value={String(clip)}
        options={[
          { id: '-1', label: 'Standing still' },
          ...animations.map(({ name }, index) => ({ id: String(index), label: name })),
        ]}
        onChange={(value) => choose(Number(value))}
        className="max-w-60"
      />
      <Select
        label="Speed"
        value={String(speed)}
        options={speeds.map((value) => ({ id: String(value), label: `${value}×` }))}
        onChange={(value) => {
          setSpeed(Number(value));
          handle.setSpeed(Number(value));
        }}
      />
    </div>
  );
}
