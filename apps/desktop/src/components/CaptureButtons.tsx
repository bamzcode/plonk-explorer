import { Camera, CircleStop, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { runExport } from '../lib/actions';
import { type Capturable, record, saveCapture } from '../lib/capture';
import { toastProblem } from '../lib/toast';
import { IconButton } from './ui';

/** A picture of a 3D view, or a video of it until stopped. */
export function CaptureButtons({ view, name }: { view: () => Capturable | null; name: string }) {
  const [recording, setRecording] = useState(false);
  const stop = useRef<(() => Promise<Blob>) | null>(null);
  // A view that goes while it is recorded drops the video.
  useEffect(
    () => () => {
      void stop.current?.();
    },
    [],
  );

  function picture() {
    const current = view();
    if (current) runExport(async () => saveCapture(await current.picture(), name, 'png'));
  }

  function toggle() {
    if (stop.current) {
      const finish = stop.current;
      stop.current = null;
      setRecording(false);
      runExport(async () => saveCapture(await finish(), name, 'webm'));
      return;
    }
    const current = view();
    if (!current) return;
    try {
      stop.current = record(current.canvas);
      setRecording(true);
    } catch (error) {
      toastProblem(`This cannot be recorded here: ${String(error)}`);
    }
  }

  return (
    <>
      <IconButton icon={Camera} label="Save a picture" onClick={picture} />
      <IconButton
        icon={recording ? CircleStop : Video}
        label={recording ? 'Stop, and save the video' : 'Record a video'}
        aria-pressed={recording}
        onClick={toggle}
        className={recording ? 'bg-pressed text-danger' : ''}
      />
    </>
  );
}
