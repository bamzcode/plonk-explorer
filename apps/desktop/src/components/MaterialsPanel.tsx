import { convertFileSrc } from '@tauri-apps/api/core';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { type MaterialReport, modelMaterials } from '../lib/model';
import type { SceneHandle } from '../lib/scene';
import { SkeletonLines } from './skeleton';
import { IconButton } from './ui';

type Loaded =
  | { state: 'loading' }
  | { state: 'ready'; materials: MaterialReport[] }
  | { state: 'failed'; error: string };

const MISSING = 'not in any ttpf store';

/** One texture of a material, as both sources below give it. */
type Slot = { name: string; note: string; picture: string | null; problem: string | null };
type Group = { title: string; note: string; slots: Slot[] };

/**
 * The surfaces of the model on show: each texture with what it is for, and why one is missing, from the description
 * written beside a model exported on its own. Characters, vehicles and assemblies have none (`glb` null for an
 * assembly): theirs are read from the model on screen (`handle`).
 */
export function MaterialsPanel({
  glb,
  handle,
  onClose,
}: {
  glb: string | null;
  handle: SceneHandle | null;
  onClose: () => void;
}) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const onScreen = useMemo(() => handle?.materials() ?? [], [handle]);

  useEffect(() => {
    if (glb === null) {
      setLoaded({ state: 'ready', materials: [] });
      return;
    }
    let current = true;
    setLoaded({ state: 'loading' });
    modelMaterials(glb).then(
      (materials) => current && setLoaded({ state: 'ready', materials }),
      (error: unknown) => current && setLoaded({ state: 'failed', error: String(error) }),
    );
    return () => {
      current = false;
    };
  }, [glb]);

  const described = loaded.state === 'ready' ? loaded.materials : [];
  const groups: Group[] =
    described.length > 0
      ? described.map((material) => ({
          title: material.shader,
          note: material.class ?? '',
          slots: material.textures.map((slot) => ({
            name: slot.slot,
            note: [slot.role, slot.width && slot.height ? `${slot.width}×${slot.height}` : null, slot.format]
              .filter(Boolean)
              .join(', '),
            picture: slot.file ? convertFileSrc(slot.file) : null,
            problem: slot.status.startsWith('ok') ? null : slot.status,
          })),
        }))
      : onScreen.map((material) => ({
          title: material.name,
          note: `${material.meshes} ${material.meshes === 1 ? 'mesh' : 'meshes'}`,
          slots: material.textures.map((texture) => ({
            name: texture.slot,
            note: texture.width > 0 ? `${texture.width}×${texture.height}` : '',
            picture: texture.thumbnail,
            problem: null,
          })),
        }));
  const slots = groups.flatMap((group) => group.slots);
  const missing = slots.filter((slot) => slot.problem === MISSING).length;

  return (
    <aside
      aria-label="Surfaces"
      className="pk-pop absolute top-3 right-3 bottom-16 z-20 flex w-[300px] flex-col overflow-hidden"
    >
      <header className="flex items-center gap-2 border-b border-line py-2 pr-2 pl-4">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">Surfaces</h3>
          <p className="text-small text-muted">
            {groups.length} materials, {slots.length} textures
            {missing > 0 && <span className="text-danger">, {missing} missing</span>}
          </p>
        </div>
        <IconButton icon={X} label="Close" onClick={onClose} />
      </header>
      <div className="min-h-0 flex-1 scroll-y px-4 pb-3">
        {loaded.state === 'loading' && <SkeletonLines count={8} className="pt-4" />}
        {loaded.state === 'failed' && <p className="pt-4 text-small text-danger select-text">{loaded.error}</p>}
        {loaded.state === 'ready' && groups.length === 0 && (
          <p className="pt-4 text-small text-muted">This model has no materials.</p>
        )}
        {missing > 0 && (
          <p className="pt-3 text-small text-muted">
            The store that holds the missing ones (<span className="font-mono text-status">data/ttdb</span>) is not in
            this folder, or still downloading. Reopen Plonk Explorer once it is there.
          </p>
        )}
        {groups.map((group, index) => (
          <section key={`${index}:${group.title}`} className="pt-4">
            <h4 className="flex items-baseline gap-2 pb-2">
              <span className="truncate font-medium select-text" title={group.title}>
                {group.title}
              </span>
              <span className="shrink-0 text-status text-muted">{group.note}</span>
            </h4>
            {group.slots.length === 0 && <p className="text-small text-muted">One flat colour, no textures.</p>}
            <ul className="flex flex-col gap-2">
              {group.slots.map((slot) => (
                <li key={slot.name} className="flex items-center gap-3">
                  <span className="checkerboard grid size-10 shrink-0 place-items-center overflow-hidden rounded-mini">
                    {slot.picture && <img src={slot.picture} alt="" className="max-h-full max-w-full object-contain" />}
                  </span>
                  <span className="min-w-0 text-small">
                    <span className="block truncate" title={slot.name}>
                      {slot.name}
                    </span>
                    <span className="block truncate text-status text-muted">{slot.note}</span>
                    {slot.problem && (
                      <span className="block truncate text-status text-danger" title={slot.problem}>
                        {slot.problem}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
