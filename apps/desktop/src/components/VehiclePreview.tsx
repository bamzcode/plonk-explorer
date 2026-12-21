import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';

import { type CatalogProgress, describeStep, onCatalogProgress, type Vehicle } from '../lib/catalog';
import { vehiclePreview } from '../lib/model';
import { ModelView } from './ModelView';
import { ItemPane } from './PartsPane';
import { IconButton, Select } from './ui';
import { useBuilt } from './useBuilt';
import { vehicleName, VehicleRows } from './VehiclesView';

/** One vehicle in full view, in one of the versions the game puts on the road (body colour, wheels, tyres). */
export function VehiclePreview({
  root,
  vehicle,
  onBack,
  onFind,
}: {
  root: string;
  vehicle: Vehicle;
  onBack: () => void;
  onFind: (model: string) => void;
}) {
  const [config, setConfig] = useState(0);
  const [progress, setProgress] = useState<CatalogProgress | null>(null);
  const { model } = vehicle;
  useEffect(() => setConfig(0), [vehicle.modelHash]);
  useEffect(() => {
    const stop = onCatalogProgress(setProgress);
    return () => void stop.then((unlisten) => unlisten());
  }, []);
  const built = useBuilt(model ? `${model}:${config}` : null, vehicle.modelHash, () => {
    setProgress(null);
    return vehiclePreview(root, model ?? '', config);
  });
  const name = vehicleName(vehicle);
  // The step under way: the whole map archive is read the first time, then the model is put together.
  const waiting = progress ? describeStep(progress) : `Putting ${name} together…`;
  const error = model
    ? built.error
    : `No model file in this copy of the game has a name Plonk Explorer can read for it${
        vehicle.nameGuess ? ` (it should be ${vehicle.nameGuess})` : ''
      }, so its 3D model cannot be found.`;

  return (
    <>
      <ModelView
        path={built.value}
        title={name}
        busy={built.busy && model ? waiting : null}
        banner={built.value ? error : null}
        error={built.value ? null : error}
      />
      <ItemPane
        title={name}
        note={[vehicle.make, model].filter(Boolean).join(', ')}
        onBack={onBack}
        glb={built.value}
        tools={model && <IconButton icon={Search} label="Find its files" size={17} onClick={() => onFind(model)} />}
      >
        {vehicle.configurations > 1 && (
          <div className="flex items-center gap-3 pb-4">
            <span className="flex-1 text-muted">Version</span>
            <Select
              label="Version"
              value={String(config)}
              options={Array.from({ length: vehicle.configurations }, (_, index) => ({
                id: String(index),
                label: `${index + 1} of ${vehicle.configurations}`,
              }))}
              onChange={(value) => setConfig(Number(value))}
            />
          </div>
        )}
        <VehicleRows vehicle={vehicle} />
      </ItemPane>
    </>
  );
}
