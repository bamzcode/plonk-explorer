import { MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';

import { type CatalogProgress, describeStep, onCatalogProgress } from '../lib/catalog';
import { type Interior, interiorScene } from '../lib/map';
import { InteriorRows } from './InteriorsView';
import { ModelView } from './ModelView';
import { ItemPane } from './PartsPane';
import { PreviewSection } from './preview';
import { CheckBox, IconButton } from './ui';
import { useBuilt } from './useBuilt';

/** An interior in 3D, with the optional states (a shop open or closed) one turns on. */
export function InteriorPreview({
  root,
  interior,
  onBack,
  onShow,
}: {
  root: string;
  interior: Interior;
  onBack: () => void;
  onShow: (interior: Interior) => void;
}) {
  const [sets, setSets] = useState<number[]>([]);
  const [progress, setProgress] = useState<CatalogProgress | null>(null);
  const { definition, archetype } = interior;
  const fresh = `${definition}:${archetype}`;
  useEffect(() => setSets([]), [fresh]);
  useEffect(() => {
    const stop = onCatalogProgress(setProgress);
    return () => void stop.then((unlisten) => unlisten());
  }, []);
  const built = useBuilt(
    definition === null ? null : sets.join(),
    fresh,
    () => {
      setProgress(null);
      return interiorScene(root, definition ?? 0, archetype, sets);
    },
    150,
  );
  const scene = built.value;
  const waiting = progress ? describeStep(progress) : 'Putting the interior together…';
  const error = definition === null ? 'What is in it was not found in the map files that were read.' : built.error;
  const missing = scene?.missing
    ? `${scene.missing.toLocaleString('en-US')} objects are left out: their models were not found.`
    : null;

  return (
    <>
      <ModelView
        path={scene?.manifest ?? null}
        title={interior.name}
        busy={built.busy && definition !== null ? waiting : null}
        banner={scene ? (error ?? missing) : null}
        error={scene ? null : error}
      />
      <ItemPane
        title={interior.name}
        note={
          scene
            ? `${scene.entities.toLocaleString('en-US')} objects, ${scene.models.toLocaleString('en-US')} different models`
            : 'Interior'
        }
        onBack={onBack}
        glb=""
        tools={<IconButton icon={MapPin} label="Show on the map" size={17} onClick={() => onShow(interior)} />}
      >
        <InteriorRows interior={interior} />
        {scene && scene.sets.length > 0 && (
          <PreviewSection title="States">
            {scene.sets.map((set, index) => (
              <CheckBox
                // oxlint-disable-next-line react/no-array-index-key -- a state is known by its place
                key={index}
                disabled={built.busy}
                on={sets.includes(index)}
                onChange={(on) => setSets(on ? [...sets, index] : sets.filter((other) => other !== index))}
                hint={set.name}
                label={
                  <span className="flex gap-3">
                    <span className="min-w-0 flex-1 truncate">{set.name}</span>
                    <span className="text-muted numbers">{set.entities}</span>
                  </span>
                }
              />
            ))}
          </PreviewSection>
        )}
        {scene && scene.rooms.length > 0 && (
          <PreviewSection title="Rooms">
            {scene.rooms.map((room, index) => (
              // oxlint-disable-next-line react/no-array-index-key -- rooms may share a name
              <p key={index} className="flex min-h-7 items-center gap-3" title={room.name}>
                <span className="min-w-0 flex-1 truncate select-text">{room.name}</span>
                <span className="text-muted numbers">{room.entities}</span>
              </p>
            ))}
          </PreviewSection>
        )}
      </ItemPane>
    </>
  );
}
