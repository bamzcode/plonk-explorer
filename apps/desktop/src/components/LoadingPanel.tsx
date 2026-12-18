import type { LucideIcon } from 'lucide-react';

import { type CatalogProgress, describeStep } from '../lib/catalog';

/** A bar filled to `ratio`, or sweeping when how far it is cannot be told. */
export function ProgressBar({ ratio }: { ratio: number | null }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={ratio === null ? undefined : Math.round(ratio * 100)}
      className="h-1.5 w-full overflow-hidden rounded-[3px] bg-pressed"
    >
      {ratio === null ? (
        <div className="progress-sweep h-full w-1/3 rounded-[3px] bg-accent" />
      ) : (
        <div className="h-full rounded-[3px] bg-accent transition-[width]" style={{ width: `${ratio * 100}%` }} />
      )}
    </div>
  );
}

/** The bar of a long operation, and always the step it is on. */
export function StepProgress({ step, idle }: { step: CatalogProgress | null; idle: string }) {
  const counted = step !== null && step.total > 0;
  const ratio = counted ? Math.min(step.done / step.total, 1) : 0;
  return (
    <div className="w-full">
      <ProgressBar ratio={counted ? ratio : null} />
      <p className="mt-2.5 min-h-5 truncate text-small text-muted numbers" title={step ? describeStep(step) : idle}>
        {step ? describeStep(step) : idle}
        {counted && `, ${Math.round(ratio * 100)}%`}
      </p>
    </div>
  );
}

/** A section's first loading: what it is doing, why it takes a while the first time, and the step it is on. */
export function LoadingPanel({
  icon: Icon,
  title,
  note,
  step,
}: {
  icon: LucideIcon;
  title: string;
  note: string;
  step: CatalogProgress | null;
}) {
  return (
    <div className="grid min-w-0 flex-1 place-items-center p-10" aria-busy="true">
      <div className="w-[440px] max-w-full">
        <Icon size={26} className="mb-3 text-muted" aria-hidden />
        <h2 className="text-title font-semibold">{title}</h2>
        <p className="mt-1.5 mb-6 text-muted">{note}</p>
        <StepProgress step={step} idle="Starting…" />
      </div>
    </div>
  );
}
