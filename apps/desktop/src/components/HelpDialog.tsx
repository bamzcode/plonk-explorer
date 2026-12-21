import { type ReactNode, useState } from 'react';

import { shortcut } from '../lib/platform';
import { Logo } from '../Logo';
import { Button, Dialog, Key, Segmented } from './ui';

const keys: [string, string][] = [
  ['Ctrl+K', 'Search the whole game'],
  ['Ctrl+F', 'Filter what is on the page'],
  ['Ctrl+T', 'New tab'],
  ['Ctrl+W', 'Close the tab'],
  ['Ctrl+1', 'Go to a tab, 1 to 9'],
  ['Alt+←', 'Back, and Alt+→ forward'],
  ['Alt+↑', 'Up one level'],
  ['Ctrl+S', 'Save your changes to the mods folder'],
  ['Ctrl+E', 'Export what is picked'],
  ['Ctrl+A', 'Pick everything in the list'],
  ['Enter', 'Open what is picked'],
  ['Shift+F10', 'Show what can be done with it'],
  ['Ctrl+O', 'Open another game folder'],
  ['F5', 'Read this folder again'],
  ['Esc', 'Close what is open, or clear the filter'],
];

const searches: [string, string][] = [
  ['bench', 'Any part of a name'],
  ['type:drawable', 'One type of file. Two words: type:texture_dictionary'],
  ['in:levels', 'Files of one archive'],
  ['size:>1mb', 'By size once unpacked: >1mb, <4kb, 1kb..2kb'],
  ['offset:0x1f0000', 'A place in an archive'],
  ['is:unnamed', 'Files whose name is not known'],
  ['/^prop_.*_01$/', 'A regular expression'],
];

const words: [string, string][] = [
  ['Archive', 'One big file that holds many, ending in .rpf. It opens like a folder.'],
  ['0x…', 'A file whose name is not known. It goes by its place in the archive.'],
  ['Hash', 'A number made from a name. The game uses these in place of most names.'],
  [
    'Moving model',
    'A model with parts that move or break: vehicles, doors, the skeletons of animals. Called a fragment by modders.',
  ],
  ['Texture', 'A picture wrapped around a model.'],
  ['Detail levels', 'Simpler copies of a model, shown from further away. Also called LODs.'],
  ['mods folder', 'Where your changes are saved. The game needs a mod loader to read it.'],
];

type Page = 'keys' | 'search' | 'words' | 'about';

/** The keys, how to search, the words used, and who made this. */
export function HelpDialog({ onClose }: { onClose: () => void }) {
  const [page, setPage] = useState<Page>('keys');
  return (
    <Dialog label="Help" onClose={onClose} className="w-[640px]">
      <div className="flex h-[min(600px,84vh)] flex-col p-[26px]">
        <header className="flex items-center">
          <h2 className="flex-1 text-dialog font-semibold">Help</h2>
          <Segmented
            label="Page"
            value={page}
            onChange={setPage}
            options={[
              { id: 'keys', label: 'Keyboard' },
              { id: 'search', label: 'Search' },
              { id: 'words', label: 'Words' },
              { id: 'about', label: 'About' },
            ]}
          />
        </header>
        <div className="mt-5 min-h-0 flex-1 scroll-y select-text">
          {page === 'keys' && (
            <Pairs
              rows={keys.map(([key, what]) => [
                <Key key={key}>{shortcut(key)}</Key>,
                what.replace('Alt+→', shortcut('Alt+→')),
              ])}
            />
          )}
          {page === 'search' && (
            <>
              <p className="pb-3 text-muted">
                Type any part of a name. These narrow it down, and can be used together:
              </p>
              <Pairs
                rows={searches.map(([code, what]) => [
                  <code key={code} className="font-mono text-code">
                    {code}
                  </code>,
                  what,
                ])}
              />
            </>
          )}
          {page === 'words' && <Pairs rows={words} />}
          {page === 'about' && <About />}
        </div>
        <div className="flex justify-end pt-5">
          <Button className="dialog" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function Pairs({ rows }: { rows: [ReactNode, string][] }) {
  return (
    <dl>
      {rows.map(([term, what], index) => (
        <div key={index} className="flex min-h-9 items-center gap-4 border-b border-line py-1.5">
          <dt className="w-[150px] shrink-0 font-medium">{term}</dt>
          <dd className="text-muted">{what}</dd>
        </div>
      ))}
    </dl>
  );
}

function About() {
  return (
    <div className="flex flex-col gap-3 pr-4">
      <div className="flex items-center gap-4 pb-2">
        <Logo className="size-12" />
        <div>
          <p className="text-title font-semibold">Plonk Explorer</p>
          <p className="text-muted">Version {import.meta.env.VITE_APP_VERSION}, part of the Plonk Suite</p>
        </div>
      </div>
      <p>
        Plonk Explorer helps you look through the files of Grand Theft Auto VI. Browse its archives like folders, search
        them all at once, and see vehicles, characters, clothes, weapons and the map in 3D. Play the sounds and
        animations, read the game&apos;s text, and export what you need for your own projects.
      </p>
      <p>
        Want to change something? Edit mode saves your version to a separate mods folder, and leaves the game&apos;s own
        files as they are.
      </p>
      <p>
        An official application made by Plonk. Plonk is not associated with Rockstar Games or Take-Two Interactive, and
        they have not made, approved or sponsored this app. It comes with none of the game&apos;s files. Grand Theft
        Auto is their trademark.
      </p>
      <p className="text-muted">
        It reads the copy of the game on this computer, and nothing is sent anywhere. Use what you export within the law
        and the game&apos;s licence. Plonk Explorer is free software under the GNU General Public License, version 3,
        and comes with no warranty.
      </p>
    </div>
  );
}
