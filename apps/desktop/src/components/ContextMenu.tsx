import { Check } from 'lucide-react';
import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { MenuAt } from '../lib/entryMenu';

/** A menu at the pointer: arrows and Enter work; Esc, a click elsewhere or leaving the window closes it. */
export function ContextMenu({ menu, onClose }: { menu: MenuAt; onClose: () => void }) {
  const list = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({ left: menu.x, top: menu.y });

  // Kept inside the window, and focused so the keyboard works at once.
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    setPlace({
      left: Math.max(Math.min(menu.x, window.innerWidth - element.offsetWidth - 4), 4),
      top: Math.max(Math.min(menu.y, window.innerHeight - element.offsetHeight - 4), 4),
    });
    const back = document.activeElement;
    element.querySelector<HTMLElement>('button:enabled')?.focus();
    return () => {
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    };
  }, [menu]);

  useEffect(() => {
    const away = (event: Event) => {
      if (!(event.target instanceof Node) || !list.current?.contains(event.target)) onClose();
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('wheel', away, true);
    window.addEventListener('blur', onClose);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('wheel', away, true);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = [...event.currentTarget.querySelectorAll('button:enabled')].filter(
      (button) => button instanceof HTMLElement,
    );
    const index = buttons.findIndex((button) => button === document.activeElement);
    const last = buttons.length - 1;
    let next: number | null = null;
    if (event.key === 'ArrowDown') next = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowUp') next = index <= 0 ? last : index - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else if (event.key === 'Escape' || event.key === 'Tab') onClose();
    else return;
    event.preventDefault();
    event.stopPropagation();
    if (next !== null) buttons[next]?.focus();
  }

  return createPortal(
    <div
      ref={list}
      role="menu"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onContextMenu={(event) => event.preventDefault()}
      style={place}
      className="pk pk-pop pk-menu fixed z-50 max-h-[80vh] w-auto! min-w-[230px] scroll-y outline-none"
    >
      {menu.items.map((item) => {
        if ('separator' in item) return <hr key={item.separator} className="mx-2 my-1.5 border-line" />;
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={item.checked}
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.run();
            }}
            className="whitespace-nowrap focus-visible:bg-hover focus-visible:outline-none disabled:opacity-35"
          >
            {item.checked !== undefined && (
              <span className="grid w-4 place-items-center">{item.checked && <Check size={15} aria-hidden />}</span>
            )}
            {Icon && <Icon size={17} className="text-muted" aria-hidden />}
            {item.label}
            {item.hint && <span className="ml-auto pl-5 font-mono text-status text-muted">{item.hint}</span>}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}
