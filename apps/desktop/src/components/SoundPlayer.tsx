import { Download, Pause, Play, Tag, Volume2 } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import { formatSeconds } from '../lib/audio';
import { onThemeChange, token } from '../lib/theme';
import { Spinner } from './skeleton';
import { Button, IconButton, Slider } from './ui';

const BARS = 240;

/** How loud the sound is, along its length: one value from 0 to 1 per bar. */
async function loudness(url: string): Promise<number[]> {
  const bytes = await (await fetch(url)).arrayBuffer();
  const buffer = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes);
  const samples = buffer.getChannelData(0);
  const step = Math.max(Math.floor(samples.length / BARS), 1);
  const peaks = Array.from({ length: BARS }, (_, bar) => {
    let peak = 0;
    for (let at = bar * step; at < (bar + 1) * step; at += 8) peak = Math.max(peak, Math.abs(samples[at] ?? 0));
    return peak;
  });
  const most = Math.max(...peaks, 0.001);
  return peaks.map((peak) => peak / most);
}

/** Plays a sound: its shape to click in, play or pause, how loud, and saving it. */
export function SoundPlayer({
  name,
  note,
  url,
  error,
  onSave,
  onLabel,
}: {
  name: string;
  note: string;
  /** Null while it is read. */
  url: string | null;
  error: string | null;
  onSave: () => void;
  /** Gives it a nickname and tags. */
  onLabel?: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bars, setBars] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [volume, setVolume] = useState(0.8);

  useEffect(() => {
    setBars([]);
    setTime(0);
    setLength(0);
    if (!url) return;
    let current = true;
    // Its shape is an extra: what cannot be read this way still plays.
    loudness(url).then(
      (value) => current && setBars(value),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [url]);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume, url]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const follow = () => {
      setTime(audio.current?.currentTime ?? 0);
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const [painted, repaint] = useState(0);
  useEffect(() => onThemeChange(() => repaint((count) => count + 1)), []);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const scale = window.devicePixelRatio || 1;
    const { clientWidth: width, clientHeight: height } = element;
    element.width = width * scale;
    element.height = height * scale;
    context.scale(scale, scale);
    const step = width / BARS;
    const past = length > 0 ? (time / length) * BARS : 0;
    const [on, off] = [token('--app-accent'), token('--app-muted')];
    for (let bar = 0; bar < BARS; bar += 1) {
      const tall = Math.max((bars[bar] ?? 0) * (height - 4), 2);
      context.globalAlpha = bar < past ? 1 : 0.45;
      context.fillStyle = bar < past ? on : off;
      context.fillRect(bar * step, (height - tall) / 2, Math.max(step - 1.5, 1), tall);
    }
  }, [bars, time, length, painted]);

  function seek(seconds: number) {
    const to = Math.min(Math.max(seconds, 0), length);
    if (audio.current) audio.current.currentTime = to;
    setTime(to);
  }

  function toggle() {
    if (playing) audio.current?.pause();
    else void audio.current?.play();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowRight') seek(time + length / 20);
    else if (event.key === 'ArrowLeft') seek(time - length / 20);
    else if (event.key === ' ') toggle();
    else return;
    event.preventDefault();
  }

  return (
    <section aria-label="Player" className="shrink-0 border-t border-line p-3.5">
      {url && (
        // oxlint-disable-next-line jsx-a11y/media-has-caption -- game sounds carry no caption track
        <audio
          ref={audio}
          key={url}
          src={url}
          autoPlay
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onLoadedMetadata={(event) => setLength(event.currentTarget.duration)}
        />
      )}
      <div className="rounded-sheet bg-stage p-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-label={playing ? 'Pause' : 'Play'}
            disabled={!url}
            onClick={toggle}
            className="grid size-11 shrink-0 place-items-center rounded-button bg-pressed hover:bg-selected disabled:opacity-35"
          >
            {playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1">
              <p className="truncate font-medium select-text" title={name}>
                {name}
              </p>
              {onLabel && <IconButton icon={Tag} size={15} label="Nickname and tags" onClick={onLabel} />}
            </div>
            <p className="truncate text-small text-muted">{note}</p>
          </div>
          <span className="flex w-[110px] items-center gap-2.5 text-muted">
            <Volume2 size={17} aria-hidden />
            <Slider label="Volume" value={volume} min={0} max={1} step={0.02} onChange={setVolume} className="flex-1" />
          </span>
          <Button look="main" size="big" icon={Download} disabled={!url} onClick={onSave}>
            Export
          </Button>
        </div>
        <div className="mt-3 flex items-center gap-4">
          <div className="relative min-w-0 flex-1">
            <canvas
              ref={canvas}
              role="slider"
              tabIndex={url ? 0 : -1}
              aria-label="Where it is"
              aria-valuemin={0}
              aria-valuemax={Math.round(length)}
              aria-valuenow={Math.round(time)}
              aria-valuetext={`${formatSeconds(time)} of ${formatSeconds(length)}`}
              onKeyDown={onKeyDown}
              onPointerDown={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                seek(((event.clientX - box.left) / box.width) * length);
              }}
              className="block h-[72px] w-full rounded-tick"
            />
            {!url && (
              <p className="absolute inset-0 flex items-center justify-center gap-2.5 text-small text-muted">
                {error ? (
                  <span className="text-danger select-text">{error}</span>
                ) : (
                  <>
                    <Spinner /> Reading the sound…
                  </>
                )}
              </p>
            )}
          </div>
          <span className="w-[86px] shrink-0 text-right text-small text-muted numbers">
            {formatSeconds(time)} of {formatSeconds(length)}
          </span>
        </div>
      </div>
    </section>
  );
}
