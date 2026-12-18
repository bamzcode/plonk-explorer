import { Check, Copy } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';

/** A small button that copies `text`, and turns into a tick for a moment. */
export function CopyButton({ text, label, className = '' }: { text: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1200);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      title={copied ? 'Copied' : label}
      aria-label={label}
      onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true))}
      className={`grid size-6 shrink-0 place-items-center rounded-tick text-muted hover:bg-hover hover:text-text ${className}`}
    >
      {copied ? <Check size={14} className="text-accent" aria-hidden /> : <Copy size={14} aria-hidden />}
    </button>
  );
}

/** A name as the game writes it, which may go on the next line after a `_`, `-`, `.` or `/`, not inside a word. */
export function Name({ children }: { children: string }) {
  return children.split(/(?<=[_\-./])/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}
