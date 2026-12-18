import type { LucideIcon } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { Button } from './ui';

/** A button with a panel of settings under it; Esc and a click elsewhere close it. */
export function Popover({
  icon,
  label,
  className = 'w-[280px]',
  children,
}: {
  icon: LucideIcon;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !host.current?.contains(event.target)) setOpen(false);
    };
    const leave = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', leave, true);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', leave, true);
    };
  }, [open]);
  return (
    <div ref={host} className="relative shrink-0">
      <Button icon={icon} look="field" aria-expanded={open} onClick={() => setOpen(!open)}>
        {label}
      </Button>
      {open && <div className={`pk-pop absolute top-full right-0 z-30 mt-1.5 p-3.5 ${className}`}>{children}</div>}
    </div>
  );
}
