import { useEffect, useMemo, useState } from 'react';

import { type Character, type CharacterParts, characterParts, characterPreview } from '../lib/characters';
import { kindLabel } from './CharactersView';
import { ModelView } from './ModelView';
import { byGroup, ItemPane, PartChoices } from './PartsPane';
import { SkeletonLines } from './skeleton';
import { GroupTitle } from './ui';
import { useBuilt } from './useBuilt';

const sorted = (offsets: number[]) => [...offsets].sort((a, b) => a - b);

const defaultsOf = ({ parts }: CharacterParts) =>
  Object.fromEntries(parts.filter((part) => part.default).map((part) => [part.group, part.offset]));

/** One character with the parts it wears: one of each kind, or an outfit the game dresses it in. */
export function CharacterPreview({
  root,
  character,
  onBack,
}: {
  root: string;
  character: Character;
  onBack: () => void;
}) {
  const [parts, setParts] = useState<CharacterParts | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** What is worn of each kind; a kind left out wears nothing. Null until the parts are known. */
  const [worn, setWorn] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    let current = true;
    setParts(null);
    setProblem(null);
    setWorn(null);
    characterParts(root, character.name).then(
      (list) => {
        if (!current) return;
        setParts(list);
        setWorn(defaultsOf(list));
      },
      (error: unknown) => current && setProblem(String(error)),
    );
    return () => {
      current = false;
    };
  }, [root, character.name]);

  const chosen = worn ? sorted(Object.values(worn)) : null;
  const key = chosen?.join() ?? null;
  const built = useBuilt(key, character.name, () => characterPreview(root, character.name, chosen), 350);
  const groups = useMemo(() => byGroup(parts?.parts ?? []), [parts]);
  const changed = parts !== null && key !== sorted(Object.values(defaultsOf(parts))).join();
  const name = character.display ?? character.name;
  const error = problem ?? built.error;

  function dress(offsets: number[]) {
    const groupOf = new Map(parts?.parts.map((part) => [part.offset, part.group]));
    const next: Record<string, number> = {};
    for (const offset of offsets) {
      const group = groupOf.get(offset);
      if (group !== undefined) next[group] = offset;
    }
    setWorn(next);
  }

  return (
    <>
      <ModelView
        path={built.value}
        title={name}
        person={character.kind !== 'animal'}
        busy={built.busy && !problem ? `Getting ${name} ready…` : null}
        banner={built.value ? error : null}
        error={built.value ? null : error}
      />
      <ItemPane title={name} note={kindLabel[character.kind]} onBack={onBack} glb={built.value}>
        {!parts && !problem && <SkeletonLines count={8} className="pt-2" />}
        {parts && parts.outfits.length > 0 && (
          <section className="pb-4">
            <GroupTitle className="pb-1.5">Outfits</GroupTitle>
            <div className="-mx-1 max-h-[220px] overflow-y-auto px-1">
              {parts.outfits.map((outfit, index) => {
                const on = sorted(outfit.parts).join() === key;
                return (
                  <button
                    key={`${index}:${outfit.label}`}
                    type="button"
                    aria-pressed={on}
                    title={outfit.label}
                    onClick={() => dress(outfit.parts)}
                    className={`flex h-[34px] w-full items-center gap-3 rounded-row px-2.5 ${on ? 'bg-selected' : 'hover:bg-hover'}`}
                  >
                    <span className="min-w-0 flex-1 truncate">{outfit.label}</span>
                    <span className="text-small text-muted numbers">{outfit.parts.length} parts</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {parts && groups.length > 0 && (
          <PartChoices
            title="Parts"
            groups={groups}
            worn={worn}
            changed={changed}
            onReset={() => setWorn(defaultsOf(parts))}
            onWear={(group, offset) =>
              setWorn((previous) => {
                const { [group]: _, ...rest } = previous ?? {};
                return offset === null ? rest : { ...rest, [group]: offset };
              })
            }
          />
        )}
      </ItemPane>
    </>
  );
}
