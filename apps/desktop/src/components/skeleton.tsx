import { LoaderCircle } from 'lucide-react';

/** A placeholder block with a slow shimmer, sized by `className` to the content it stands for. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton block rounded-tick ${className}`} />;
}

/** Text lines still loading: `count` bars of varied widths. */
export function SkeletonLines({ count, className = '' }: { count: number; className?: string }) {
  const widths = ['w-11/12', 'w-4/5', 'w-full', 'w-2/3', 'w-5/6', 'w-3/4'];
  return (
    <span aria-hidden="true" className={`flex flex-col gap-2 ${className}`}>
      {Array.from({ length: count }, (_, line) => (
        <Skeleton key={line} className={`h-3 ${widths[line % widths.length]}`} />
      ))}
    </span>
  );
}

/** A turning ring: work under way. */
export function Spinner({ size = 16, className = '' }: { size?: number; className?: string }) {
  return <LoaderCircle size={size} aria-hidden className={`animate-spin text-accent ${className}`} />;
}

/** Over content that is being replaced: the old content stays, with what is going on said over it. */
export function BusyOverlay({ label }: { label: string }) {
  return (
    <div role="status" className="absolute inset-0 z-10 grid place-items-center">
      <span className="pk-pop flex items-center gap-2.5 rounded-button! px-4 py-2.5 text-small shadow-none!">
        <Spinner />
        {label}
      </span>
    </div>
  );
}

/** The space a 3D view will take, while its first model loads. */
export function StageSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="absolute inset-0 grid place-items-center text-small text-muted">
      <span className="flex items-center gap-2.5 px-6 text-center">
        <Spinner className="shrink-0" />
        {label}
      </span>
    </div>
  );
}

/** The space a text document takes while it is read or the editor loads: lines of code, top to bottom. */
export function CodeSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="absolute inset-0 overflow-hidden px-6 py-5">
      <SkeletonLines count={28} className="max-w-3xl" />
    </div>
  );
}

/** A list still loading: rows as tall as the real ones. */
export function ListSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="min-h-0 flex-1 overflow-hidden px-5 pt-10">
      {Array.from({ length: 12 }, (_, line) => (
        <div key={line} className="flex h-[42px] items-center gap-3 px-2.5">
          <Skeleton className="size-7 rounded-mini" />
          <Skeleton className={`h-3 ${['w-40', 'w-56', 'w-48', 'w-36'][line % 4]}`} />
          <Skeleton className="ml-auto h-3 w-16" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>
  );
}
