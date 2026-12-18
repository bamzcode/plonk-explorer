import { formatSeconds } from '../lib/audio';
import type { Entry } from '../lib/fs';
import { movieInfo } from '../lib/movies';
import { PENDING, Properties, type PropertyRow, useSettled } from './preview';

/** What the head of a Bink video says; its pictures are not decoded. */
export function MovieDetails({ root, entry, rows }: { root: string; entry: Entry; rows: PropertyRow[] }) {
  const info = useSettled(entry.path, () => movieInfo(root, entry.path), 150);
  const movie = info.state === 'ready' ? info.value : null;
  function later(value: string | number | null): string | number | null | typeof PENDING {
    if (movie) return value;
    return info.state === 'failed' ? null : PENDING;
  }
  const sound = movie?.audio
    .map((track) => `${(track.sampleRate / 1000).toFixed(1)} kHz ${track.stereo ? 'stereo' : 'mono'}`)
    .join(', ');

  return (
    <>
      <Properties
        rows={[
          ...rows,
          ['Format', later(movie && (movie.signature.startsWith('KB2') ? 'Bink 2' : 'Bink'))],
          ['Picture', later(movie && `${movie.width} × ${movie.height}`)],
          ['Length', later(movie && formatSeconds(movie.seconds))],
          ['Frames', later(movie && `${movie.frames.toLocaleString('en-US')} at ${movie.fps.toFixed(2)} a second`)],
          ['Sound', later(movie && (sound || 'None'))],
        ]}
      />
      {movie && !movie.intact && (
        <p className="pt-3 text-danger">Its list of frames is cut short: the file may be incomplete.</p>
      )}
      {info.state === 'failed' && <p className="pt-3 text-danger select-text">{info.error}</p>}
      <p className="pt-3 text-small text-muted">
        Videos do not play here. Export it, then open it in a player that reads Bink.
      </p>
    </>
  );
}
