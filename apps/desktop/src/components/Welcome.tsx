import { Folder, FolderOpen } from 'lucide-react';

import { explain } from '../lib/problem';
import { splitPath } from '../lib/toast';
import { Logo } from '../Logo';
import { Button, GroupTitle } from './ui';

/** Before a game folder is open: the one thing to do, and the folders opened before. */
export function Welcome({
  error,
  games,
  onChoose,
  onOpen,
}: {
  error: string | null;
  games: string[];
  onChoose: () => void;
  onOpen: (path: string) => void;
}) {
  return (
    <main className="pk-sheet grid min-h-0 flex-1 scroll-y place-items-center rounded-none! p-10">
      <div className="flex w-[440px] max-w-full flex-col items-start">
        <Logo className="mb-6 size-14" />
        <h1 className="text-[26px] leading-tight font-semibold">Open your game folder</h1>
        <p className="mt-2 text-muted">
          Pick the folder the game is installed in. It holds files such as common.rpf, levels.rpf and packs.rpf.
        </p>
        <Button look="main" size="big" icon={FolderOpen} onClick={onChoose} className="mt-6">
          Choose the folder
        </Button>
        {error && (
          <div role="alert" className="mt-5 w-full rounded-control bg-field p-3 select-text">
            <p className="text-danger">{explain(error) ?? 'That folder did not open.'}</p>
            <p className="mt-1 font-mono text-status break-words text-muted">{error}</p>
          </div>
        )}
        {games.length > 0 && (
          <section className="mt-8 w-full">
            <GroupTitle className="pb-1">Opened before</GroupTitle>
            <div className="-mx-3">
              {games.map((path) => (
                <button
                  key={path}
                  type="button"
                  title={path}
                  onClick={() => onOpen(path)}
                  className="flex h-[42px] w-full items-center gap-3 rounded-control px-3 hover:bg-hover"
                >
                  <Folder size={18} className="text-folder" aria-hidden />
                  <span className="max-w-[50%] shrink-0 truncate">{splitPath(path).name}</span>
                  <span className="min-w-0 truncate text-small text-muted">{path}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <p className="mt-8 text-small text-muted">
          Plonk Explorer only reads your game. Nothing is sent anywhere, and nothing in it changes. An official Plonk
          app. Plonk is not associated with Rockstar Games.
        </p>
      </div>
    </main>
  );
}
