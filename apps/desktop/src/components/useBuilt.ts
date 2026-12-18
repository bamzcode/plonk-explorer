import { useEffect, useRef, useState } from 'react';

/** Something put together by the backend, the last one kept until the next is there. */
export type Built<T> = { value: T | null; busy: boolean; error: string | null };

/**
 * Puts something together again each time `key` changes, once changes pause for `delay` ms. `fresh` starts over with
 * nothing on show: another thing altogether, not the same one changed. A null `key` waits.
 */
export function useBuilt<T>(key: string | null, fresh: string, build: () => Promise<T>, delay = 0): Built<T> {
  const [built, setBuilt] = useState<Built<T>>({ value: null, busy: true, error: null });
  const latest = useRef(build);
  latest.current = build;

  useEffect(() => setBuilt({ value: null, busy: true, error: null }), [fresh]);
  useEffect(() => {
    if (key === null) return;
    let current = true;
    const timer = window.setTimeout(() => {
      setBuilt((previous) => ({ ...previous, busy: true, error: null }));
      latest.current().then(
        (value) => current && setBuilt({ value, busy: false, error: null }),
        (error: unknown) => current && setBuilt((previous) => ({ ...previous, busy: false, error: String(error) })),
      );
    }, delay);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [key, fresh]);

  return built;
}
