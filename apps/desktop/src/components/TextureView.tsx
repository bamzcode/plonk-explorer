import { Download, FolderDown, Maximize2, Minimize2 } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { runExport } from '../lib/actions';
import { saveTexture, saveTextures } from '../lib/export';
import type { Entry } from '../lib/fs';
import { type ResourceDetails, resourceInfo, texturePreview } from '../lib/resource';
import { ErrorPanel } from './ErrorPanel';
import { type Loaded, useSettled } from './preview';
import { BusyOverlay, ListSkeleton } from './skeleton';
import { Stage } from './Stage';
import { IconButton, Select, ToggleIcon } from './ui';

type Channel = 'rgba' | 'rgb' | 'r' | 'g' | 'b' | 'a';

const channels: [Channel, string][] = [
  ['rgba', 'Colour and alpha'],
  ['rgb', 'Colour, alpha ignored'],
  ['r', 'Red only'],
  ['g', 'Green only'],
  ['b', 'Blue only'],
  ['a', 'Alpha only'],
];

/** Keeps `channel` of the pixels: a single one shows as grey, opaque. */
export function pickChannel(pixels: Uint8ClampedArray, channel: Channel): void {
  if (channel === 'rgba') return;
  const offset = { rgb: -1, r: 0, g: 1, b: 2, a: 3 }[channel];
  for (let at = 0; at < pixels.length; at += 4) {
    if (offset >= 0) {
      const value = pixels[at + offset] ?? 0;
      pixels[at] = value;
      pixels[at + 1] = value;
      pixels[at + 2] = value;
    }
    pixels[at + 3] = 255;
  }
}

/** The textures of a resource, one at a time: every mip that reads, channel by channel, saved as PNG or DDS. */
export function TextureView({ root, entry, actions }: { root: string; entry: Entry; actions?: ReactNode }) {
  const details = useSettled<ResourceDetails>(entry.path, () => resourceInfo(root, entry.path), 0);
  const [index, setIndex] = useState(0);
  const [mip, setMip] = useState(0);
  const [channel, setChannel] = useState<Channel>('rgba');
  const [actualSize, setActualSize] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => setIndex(0), [entry.path]);
  useEffect(() => setMip(0), [index, entry.path]);

  const textures = details.state === 'ready' ? details.value.textures : [];
  const shown = textures[index] ?? null;
  const image: Loaded<string> = useSettled(
    `${entry.path}:${shown?.index ?? -1}:${mip}`,
    shown ? () => texturePreview(root, entry.path, shown.index, mip) : null,
    0,
  );
  const url = image.state === 'ready' ? image.value : null;
  /** The picture on screen; it stays while the next one is read. */
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!url) return;
    let current = true;
    const picture = new Image();
    picture.src = url;
    picture
      .decode()
      // Premultiplied alpha would lose the colours under transparent pixels.
      .then(() => createImageBitmap(picture, { premultiplyAlpha: 'none' }))
      .then(
        (value) => current && setBitmap(value),
        (error: unknown) => current && setProblem(String(error)),
      );
    return () => {
      current = false;
      URL.revokeObjectURL(url);
    };
  }, [url]);
  useEffect(() => setProblem(null), [url, entry.path]);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !bitmap) return;
    element.width = bitmap.width;
    element.height = bitmap.height;
    const context = element.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    context.drawImage(bitmap, 0, 0);
    if (channel !== 'rgba') {
      const data = context.getImageData(0, 0, bitmap.width, bitmap.height);
      pickChannel(data.data, channel);
      context.putImageData(data, 0, 0);
    }
  }, [bitmap, channel]);

  if (details.state === 'failed') return <ErrorPanel title="These textures cannot be read" error={details.error} />;
  if (details.state === 'ready' && textures.length === 0) {
    return (
      <ErrorPanel
        title="No texture here"
        error="This file holds no texture that can be read yet. View its bytes to look inside."
      />
    );
  }

  return (
    <main aria-label={entry.name} className="flex min-w-0 flex-1 gap-3.5 p-3.5">
      <Stage className="checkerboard min-w-0 flex-1">
        <div className="absolute inset-0 overflow-auto">
          <div
            className={`grid place-items-center px-6 py-16 ${actualSize ? 'min-h-full w-max min-w-full' : 'absolute inset-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]'}`}
          >
            <canvas
              ref={canvas}
              className={actualSize ? '' : 'max-h-full max-w-full object-contain'}
              style={{ imageRendering: actualSize ? 'pixelated' : 'auto' }}
            />
          </div>
        </div>
        {(image.state === 'loading' || details.state !== 'ready') && <BusyOverlay label="Reading the texture…" />}
        {(image.state === 'failed' || problem) && (
          <p
            role="alert"
            className="pk-pop absolute top-3 left-3 z-20 max-w-[70%] px-4 py-2.5 text-small text-danger select-text"
          >
            {image.state === 'failed' ? image.error : problem}
          </p>
        )}
        <div className="pk-pop absolute top-2.5 right-2.5 flex gap-0.5 rounded-button! p-0.5 shadow-none!">
          {actions}
          <ToggleIcon
            icon={actualSize ? Minimize2 : Maximize2}
            label={actualSize ? 'Fit in the view' : 'Actual size'}
            on={actualSize}
            onClick={() => setActualSize(!actualSize)}
          />
          <IconButton
            icon={Download}
            label="Save this texture"
            disabled={!shown}
            onClick={() => shown && runExport(() => saveTexture(root, entry.path, shown.index, shown.name))}
          />
          <IconButton
            icon={FolderDown}
            label="Save every texture as PNG"
            disabled={textures.length === 0}
            onClick={() => runExport(() => saveTextures(root, entry.path, 'png'))}
          />
        </div>
        {shown && (
          <div className="pk-pop absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-button! p-1 shadow-none!">
            <Select
              label="Channel"
              value={channel}
              options={channels.map(([id, label]) => ({ id, label }))}
              onChange={(value) => setChannel(channels.find(([id]) => id === value)?.[0] ?? 'rgba')}
            />
            {shown.readableMips > 1 && (
              <Select
                label="Size"
                value={String(mip)}
                options={Array.from({ length: shown.readableMips }, (_, level) => ({
                  id: String(level),
                  label: `${Math.max(shown.width >> level, 1)} × ${Math.max(shown.height >> level, 1)}`,
                }))}
                onChange={(value) => setMip(Number(value))}
              />
            )}
            <span className="px-2.5 text-small text-muted">{shown.format}</span>
          </div>
        )}
      </Stage>
      {(details.state !== 'ready' || textures.length > 1) && (
        <div className="flex w-[220px] shrink-0 flex-col">
          <h3 className="pb-2 text-small font-medium text-muted">{textures.length || ''} textures</h3>
          {details.state !== 'ready' && <ListSkeleton />}
          <div
            role="listbox"
            aria-label="Textures"
            tabIndex={0}
            onKeyDown={(event) => {
              const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
              if (!step) return;
              event.preventDefault();
              const next = Math.min(Math.max(index + step, 0), textures.length - 1);
              setIndex(next);
              event.currentTarget.children[next]?.scrollIntoView({ block: 'nearest' });
            }}
            className="min-h-0 flex-1 scroll-y focus-visible:outline-offset-0"
          >
            {textures.map((texture, position) => (
              <div
                key={texture.index}
                role="option"
                tabIndex={-1}
                aria-selected={position === index}
                onClick={() => setIndex(position)}
                className={`rounded-row px-2.5 py-1.5 ${position === index ? 'bg-selected' : 'hover:bg-hover'}`}
              >
                <span className="block truncate" title={texture.name}>
                  {texture.name || `Texture ${texture.index + 1}`}
                </span>
                <span className="block truncate text-status text-muted numbers">
                  {texture.width} × {texture.height}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
