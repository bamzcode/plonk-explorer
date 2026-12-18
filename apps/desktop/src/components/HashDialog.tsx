import { useMemo, useState } from 'react';

import { hashNames } from '../lib/bytes';
import { formatHash, joaat, parseHash } from '../lib/hash';
import { CopyButton } from './copy';
import { useSettled } from './preview';
import { Button, Dialog } from './ui';

/** Turns names into the numbers the game knows them by, and numbers back into names; one per line. */
export function HashDialog({ root, onClose }: { root: string; onClose: () => void }) {
  const [text, setText] = useState('');
  const lines = useMemo(
    () =>
      text
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 200),
    [text],
  );
  return (
    <Dialog label="Names and hashes" onClose={onClose} className="w-[600px]">
      <div className="flex max-h-[88vh] flex-col p-[26px]">
        <h2 className="text-dialog font-semibold">Names and hashes</h2>
        <p className="mt-1 text-muted">
          The game stores most names as a number, called a hash. Type a name to get its hash, or a hash to look for its
          name.
        </p>
        <textarea
          autoFocus
          rows={3}
          value={text}
          aria-label="Names or hashes, one per line"
          placeholder="surfvan, or 0x9a3f12bc. One per line"
          spellCheck={false}
          onChange={(event) => setText(event.target.value)}
          className="mt-4 shrink-0 resize-none rounded-control bg-field px-3 py-2.5 font-mono text-code text-text placeholder:text-muted"
        />
        {lines.length > 0 && (
          <div className="mt-4 min-h-0 overflow-y-auto select-text">
            <table className="w-full text-left">
              <thead className="text-small text-muted">
                <tr>
                  <th className="h-8 font-medium">Name</th>
                  <th className="w-[120px] font-medium">Hex</th>
                  <th className="w-[120px] font-medium">Number</th>
                  <th className="w-[120px] font-medium">Signed</th>
                  <th className="w-8" aria-label="Copy" />
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <HashRow key={`${index}:${line}`} root={root} line={line} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex justify-end pt-6">
          <Button className="dialog" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function HashRow({ root, line }: { root: string; line: string }) {
  const typed = parseHash(line);
  const names = useSettled(line, typed === null ? null : () => hashNames(root, typed), 250);
  const hash = typed ?? joaat(line);
  let name = line;
  if (typed !== null) {
    name = 'Looking…';
    if (names.state === 'ready') name = names.value.map((found) => found.name).join(', ') || 'Name not known';
    if (names.state === 'failed') name = 'Name not known';
  }
  return (
    <tr className="border-t border-line">
      <td className="max-w-0 truncate py-1.5 pr-3" title={name}>
        {name}
      </td>
      <td className="font-mono text-code">0x{formatHash(hash)}</td>
      <td className="font-mono text-code">{hash}</td>
      <td className="font-mono text-code">{hash | 0}</td>
      <td>
        <CopyButton text={`0x${formatHash(hash)}`} label="Copy the hash" />
      </td>
    </tr>
  );
}
