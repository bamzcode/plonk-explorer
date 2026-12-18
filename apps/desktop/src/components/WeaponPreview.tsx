import { useEffect, useMemo, useState } from 'react';

import { type Weapon, type WeaponPart, weaponParts, weaponPreview } from '../lib/weapons';
import { ModelView } from './ModelView';
import { byGroup, ItemPane, PartChoices } from './PartsPane';
import { Properties } from './preview';
import { SkeletonLines } from './skeleton';
import { useBuilt } from './useBuilt';

const defaultsOf = (parts: WeaponPart[]) =>
  Object.fromEntries(parts.filter((part) => part.default).map((part) => [part.group, part.offset]));
const keyOf = (fitted: Record<string, number>) =>
  Object.values(fitted)
    .sort((a, b) => a - b)
    .join();

/** One weapon built from its parts, each of which can be changed for another that fits. */
export function WeaponPreview({ root, weapon, onBack }: { root: string; weapon: Weapon; onBack: () => void }) {
  const [parts, setParts] = useState<WeaponPart[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** What is fitted in each place; a place left out stays empty. Null until the parts are known. */
  const [fitted, setFitted] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    let current = true;
    setParts(null);
    setProblem(null);
    setFitted(null);
    weaponParts(root, weapon.name).then(
      (list) => {
        if (!current) return;
        setParts(list);
        setFitted(defaultsOf(list));
      },
      (error: unknown) => current && setProblem(String(error)),
    );
    return () => {
      current = false;
    };
  }, [root, weapon.name]);

  const key = fitted ? keyOf(fitted) : null;
  const built = useBuilt(
    key,
    weapon.name,
    () =>
      weaponPreview(
        root,
        weapon.name,
        Object.values(fitted ?? {}).sort((a, b) => a - b),
      ),
    350,
  );
  const groups = useMemo(() => byGroup(parts ?? []), [parts]);
  const left = built.value?.unmounted ?? [];
  const error = problem ?? built.error;
  const notice = error ?? (left.length > 0 ? `Left out, as nothing holds them: ${left.join(', ')}` : null);

  return (
    <>
      <ModelView
        path={built.value?.manifest ?? null}
        title={weapon.name}
        busy={built.busy && !problem ? 'Building it from its parts…' : null}
        banner={built.value ? notice : null}
        error={built.value ? null : error}
      />
      <ItemPane title={weapon.name} note={weapon.className} onBack={onBack} glb={built.value?.manifest ?? ''}>
        {!parts && !problem && <SkeletonLines count={8} className="pt-2" />}
        {parts?.length === 0 && <p className="pb-4 text-muted">It has no parts to change.</p>}
        {parts && groups.length > 0 && (
          <div className="pb-4">
            <PartChoices
              title="Parts"
              groups={groups}
              worn={fitted}
              changed={key !== keyOf(defaultsOf(parts))}
              onReset={() => setFitted(defaultsOf(parts))}
              onWear={(group, offset) =>
                setFitted((previous) => {
                  const { [group]: _, ...rest } = previous ?? {};
                  return offset === null ? rest : { ...rest, [group]: offset };
                })
              }
            />
          </div>
        )}
        <Properties
          rows={[
            ['Make', weapon.make],
            ['Model', weapon.model, true],
            ['Inside', weapon.archive],
          ]}
        />
        <p className="pt-3 text-small text-muted">
          Built from several files. To export a part, find it in the archive by its name.
        </p>
      </ItemPane>
    </>
  );
}
