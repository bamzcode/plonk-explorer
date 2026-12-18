import { CircleQuestionMark, Minus, Moon, Plus, Square, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { chrome, shortcut } from '../lib/platform';
import { currentTheme, setTheme, type Theme } from '../lib/theme';
import { closeWindow, minimise, paintWindow, toggleMaximise } from '../lib/window';
import { Logo } from '../Logo';
import { IconButton } from './ui';

export type TabTitle = { id: number; title: string; edited: boolean };

/** The top of the window: whose app it is, the tabs, the look, and the window's buttons where the system has none. */
export function TitleBar({
  tabs,
  active,
  onSelect,
  onClose,
  onNew,
  onHelp,
}: {
  tabs: TabTitle[];
  active: number;
  onSelect: (id: number) => void;
  onClose: (id: number) => void;
  /** Null without a game folder: there is nothing to open in a tab. */
  onNew: (() => void) | null;
  onHelp: () => void;
}) {
  const [theme, setShown] = useState<Theme>(currentTheme);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[data-on]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active, tabs.length]);

  function toggleTheme() {
    const next = theme === 'dark' ? 'bright' : 'dark';
    setTheme(next);
    paintWindow(next);
    setShown(next);
  }

  return (
    <header data-tauri-drag-region className="pk-bar relative z-10">
      <div
        data-tauri-drag-region
        className={`pk-brand pointer-events-none ${onNew ? 'w-[var(--app-sidebar)]' : ''} ${chrome === 'mac' ? 'pl-[86px]!' : ''}`}
      >
        <Logo className="size-[22px]" />
        Plonk Explorer
      </div>
      <div data-tauri-drag-region className="flex h-full min-w-0 flex-1 items-end gap-1 pl-[18px]">
        <div
          ref={strip}
          role="tablist"
          aria-label="Tabs"
          className="pk-tabs min-w-0 [scrollbar-width:none] overflow-x-auto"
        >
          {tabs.map(({ id, title, edited }) => (
            <div
              key={id}
              data-on={id === active || undefined}
              onAuxClick={(event) => {
                // The wheel's button closes a tab, as in a browser.
                if (event.button === 1) onClose(id);
              }}
              className={`pk-tab min-w-0 shrink-0 ${id === active ? 'on' : ''}`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={id === active}
                title={title}
                onClick={() => onSelect(id)}
                className="flex items-center gap-2"
              >
                <span className="truncate">{title}</span>
                {edited && <span className="pk-dot" role="img" aria-label="Edited" />}
              </button>
              <button type="button" aria-label={`Close ${title}`} onClick={() => onClose(id)} className="pk-ib">
                <X size={14} aria-hidden />
              </button>
            </div>
          ))}
        </div>
        {onNew && <IconButton icon={Plus} size={17} label={`New tab (${shortcut('Ctrl+T')})`} onClick={onNew} />}
      </div>
      <IconButton icon={CircleQuestionMark} size={17} label="Help (F1)" onClick={onHelp} />
      <IconButton
        icon={theme === 'dark' ? Sun : Moon}
        size={17}
        label={theme === 'dark' ? 'Switch to light' : 'Switch to dark'}
        onClick={toggleTheme}
        className="mr-1.5"
      />
      {(chrome === 'windows' || chrome === 'page') && (
        <>
          <button type="button" aria-label="Minimise" onClick={minimise} className="pk-win">
            <Minus size={16} aria-hidden />
          </button>
          <button type="button" aria-label="Maximise" onClick={toggleMaximise} className="pk-win">
            <Square size={13} aria-hidden />
          </button>
          <button type="button" aria-label="Close" onClick={closeWindow} className="pk-win close">
            <X size={17} aria-hidden />
          </button>
        </>
      )}
    </header>
  );
}
