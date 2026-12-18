import { useEffect, useRef, useState } from 'react';

import type { Entry } from '../lib/fs';
import { pictureOf } from '../lib/types';
import { EntryIcon } from './EntryIcon';

/** A picture of a model or a texture, drawn once it comes into view; the icon of what has none. */
export function Thumb({ root, entry, className = '' }: { root: string; entry: Entry; className?: string }) {
  const host = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const of = pictureOf(entry);

  useEffect(() => {
    const element = host.current;
    setUrl(null);
    setDrawing(false);
    if (!element || !of) return;
    let current = true;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((seen) => seen.isIntersecting)) return;
      observer.disconnect();
      setDrawing(true);
      void import('../lib/thumbs')
        .then(({ thumbnail }) => (current ? thumbnail(root, entry.path, of) : null))
        .then(
          (value) => current && setUrl(value),
          () => undefined,
        )
        .finally(() => current && setDrawing(false));
    });
    observer.observe(element);
    return () => {
      current = false;
      observer.disconnect();
    };
  }, [root, entry.path, of]);

  return (
    <span ref={host} className={`relative grid place-items-center overflow-hidden ${className}`}>
      {url ? (
        <img
          src={url}
          alt=""
          className={`absolute inset-0 size-full ${of === 'texture' ? 'object-cover' : 'object-contain'}`}
        />
      ) : (
        <>
          {drawing && <span className="skeleton absolute inset-0" aria-hidden />}
          <EntryIcon entry={entry} size={30} />
        </>
      )}
    </span>
  );
}
