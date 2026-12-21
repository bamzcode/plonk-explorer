import { save } from '@tauri-apps/plugin-dialog';
import { CarFront, Download, FileDown, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { copyText, runExport } from '../lib/actions';
import { saveExport, type Vehicle, vehicleList, vehiclesCsv } from '../lib/catalog';
import type { MenuItem } from '../lib/entryMenu';
import { saveModel } from '../lib/export';
import { vehiclePreview } from '../lib/model';
import { ContextMenu } from './ContextMenu';
import { type Column, DataTable, Mono, NameCell } from './DataTable';
import { ModelPreview, PreviewPane, Properties, useSettled } from './preview';
import { SectionGate } from './SectionGate';
import { Button, IconButton, PageHead } from './ui';
import { useSection } from './useSection';

const number = (value: number | null, digits = 0) =>
  value === null ? '' : value.toLocaleString('en-US', { maximumFractionDigits: digits });

export const vehicleName = (vehicle: Vehicle) =>
  vehicle.displayName ?? vehicle.model ?? vehicle.nameGuess ?? vehicle.modelHash;

function Swatch({ colour }: { colour: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="size-4 shrink-0 rounded-tick border border-line" style={{ background: colour }} />
      <Mono>{colour}</Mono>
    </span>
  );
}

const columns: Column<Vehicle>[] = [
  {
    id: 'name',
    label: 'Name',
    width: 'minmax(150px,1.3fr)',
    sort: vehicleName,
    cell: (vehicle) => (
      <NameCell lead={<CarFront size={18} className="text-model" aria-hidden />}>{vehicleName(vehicle)}</NameCell>
    ),
  },
  { id: 'make', label: 'Make', width: 'minmax(90px,0.7fr)', sort: (v) => v.make, cell: (v) => v.make },
  {
    id: 'model',
    label: 'Model',
    width: 'minmax(100px,0.8fr)',
    from: 760,
    sort: (v) => v.model ?? v.modelHash,
    cell: (v) => <Mono>{v.model ?? v.modelHash}</Mono>,
  },
  {
    id: 'speed',
    label: 'Top speed',
    width: '108px',
    align: 'right',
    sort: (v) => v.maxSpeed,
    cell: (v) => v.maxSpeed !== null && `${number(v.maxSpeed)} km/h`,
  },
  {
    id: 'mass',
    label: 'Weight',
    width: '98px',
    align: 'right',
    sort: (v) => v.mass,
    cell: (v) => v.mass !== null && `${number(v.mass)} kg`,
  },
  { id: 'gears', label: 'Gears', width: '78px', align: 'right', sort: (v) => v.gears, cell: (v) => number(v.gears) },
  {
    id: 'colour',
    label: 'Colour',
    width: '118px',
    from: 700,
    sort: (v) => v.colour,
    cell: (v) => v.colour && <Swatch colour={v.colour} />,
  },
  {
    id: 'handling',
    label: 'Handling',
    width: '120px',
    extra: true,
    sort: (v) => v.handlingName ?? v.handlingId,
    cell: (v) => <Mono>{v.handlingName ?? v.handlingId}</Mono>,
  },
  {
    id: 'configurations',
    label: 'Versions',
    width: '90px',
    align: 'right',
    extra: true,
    sort: (v) => v.configurations,
    cell: (v) => number(v.configurations),
  },
  {
    id: 'hash',
    label: 'Hash',
    width: '104px',
    extra: true,
    sort: (v) => v.modelHash,
    cell: (v) => <Mono>{v.modelHash}</Mono>,
  },
];

async function exportTable(vehicles: Vehicle[], format: 'csv' | 'json'): Promise<string | null> {
  const path = await save({
    title: 'Save the table',
    defaultPath: `vehicles.${format}`,
    filters: [{ name: format.toUpperCase(), extensions: [format] }],
  });
  if (!path) return null;
  await saveExport(path, format === 'csv' ? vehiclesCsv(vehicles) : `${JSON.stringify(vehicles, null, 2)}\n`);
  return path;
}

type Props = {
  root: string;
  filter: string;
  onFilter: (text: string) => void;
  onOpen: (vehicle: Vehicle) => void;
  /** Lists the files with that in their name. */
  onFind: (model: string) => void;
};

/** Every vehicle with how it drives; picked, it turns in 3D, and two can be compared. */
export function VehiclesView(props: Props) {
  const section = useSection(props.root, () => vehicleList(props.root));
  return (
    <SectionGate
      section={section}
      icon={CarFront}
      title="Reading the vehicles"
      note="The first time, packs.rpf and data.rpf are read from end to end. After that this page opens at once."
      failed="The vehicles could not be read"
    >
      {(catalog) => <Vehicles {...props} all={catalog.vehicles} />}
    </SectionGate>
  );
}

function Vehicles({ root, filter, onFilter, onOpen, onFind, all }: Props & { all: Vehicle[] }) {
  const [selected, setSelected] = useState<Vehicle | null>(null);
  const [compared, setCompared] = useState<Vehicle | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((v) =>
      [v.displayName, v.model, v.make, v.modelHash, v.handlingName].some((text) =>
        text?.toLowerCase().includes(needle),
      ),
    );
  }, [all, filter]);
  const picked = new Set([selected, compared].filter((v) => v !== null).map((v) => v.modelHash));

  const menuOf = (vehicle: Vehicle): MenuItem[] => {
    const { model } = vehicle;
    return [
      { label: 'Open', hint: 'Enter', run: () => onOpen(vehicle) },
      ...(selected && selected !== vehicle
        ? [{ label: `Compare with ${vehicleName(selected)}`, run: () => setCompared(vehicle) }]
        : []),
      ...(model ? [{ label: 'Find its files', run: () => onFind(model) }] : []),
      { separator: 'copy' },
      ...(model ? [{ label: 'Copy model name', run: () => void copyText(model) }] : []),
      { label: 'Copy hash', hint: vehicle.modelHash, run: () => void copyText(vehicle.modelHash) },
    ];
  };

  return (
    <>
      <main aria-label="Vehicles" className="flex min-w-0 flex-1 flex-col">
        <PageHead
          title="Vehicles"
          note={`${all.length.toLocaleString('en-US')} cars, boats, bikes and more`}
          filter={filter}
          onFilter={onFilter}
        >
          <IconButton
            icon={FileDown}
            label="Save this table"
            onClick={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              setMenu({
                x: box.right - 230,
                y: box.bottom + 4,
                items: [
                  { label: 'For a spreadsheet (CSV)', run: () => runExport(() => exportTable(rows, 'csv')) },
                  { label: 'For a program (JSON)', run: () => runExport(() => exportTable(rows, 'json')) },
                ],
              });
            }}
          />
        </PageHead>
        <DataTable
          id="vehicles"
          label="Vehicles"
          rows={rows}
          columns={columns}
          rowKey={(vehicle) => vehicle.modelHash}
          name={vehicleName}
          selected={selected?.modelHash ?? null}
          picked={picked}
          onPick={(vehicle, mode) => {
            if (mode !== 'one' && selected && selected !== vehicle) setCompared(vehicle);
            else {
              setSelected(vehicle);
              setCompared(null);
            }
          }}
          onOpen={onOpen}
          onMenu={(vehicle, x, y) => setMenu({ x, y, items: menuOf(vehicle) })}
          empty="Nothing here matches that."
          resetKey={root}
        />
      </main>
      {selected && compared && <ComparePane vehicles={[selected, compared]} onClose={() => setCompared(null)} />}
      {selected && !compared && (
        <VehiclePane root={root} vehicle={selected} onOpen={() => onOpen(selected)} menu={menuOf(selected)} />
      )}
      {menu && <ContextMenu menu={menu} onClose={() => setMenu(null)} />}
    </>
  );
}

/** What two vehicles are compared on. */
const comparedOn: {
  label: string;
  key: 'mass' | 'maxSpeed' | 'gears' | 'driveForce' | 'steeringLock';
  unit: string;
}[] = [
  { label: 'Top speed', key: 'maxSpeed', unit: ' km/h' },
  { label: 'Engine force', key: 'driveForce', unit: '' },
  { label: 'Weight', key: 'mass', unit: ' kg' },
  { label: 'Gears', key: 'gears', unit: '' },
  { label: 'Steering', key: 'steeringLock', unit: ' rad' },
];

/** Two vehicles side by side: each value as a bar against the greater of the two. */
function ComparePane({ vehicles, onClose }: { vehicles: [Vehicle, Vehicle]; onClose: () => void }) {
  const [first, second] = vehicles;
  const bars = ['bg-model', 'bg-texture'];
  return (
    <PreviewPane title="Compared" note={`${vehicleName(first)} and ${vehicleName(second)}`}>
      <div className="border-t border-line">
        {comparedOn.map(({ label, key, unit }) => {
          const values = [first[key], second[key]];
          const most = Math.max(...values.map((value) => value ?? 0), 1e-9);
          return (
            <div key={key} className="border-b border-line py-3">
              <p className="pb-1.5 text-muted">{label}</p>
              {vehicles.map((vehicle, side) => {
                const value = values[side] ?? null;
                return (
                  <div key={vehicle.modelHash} className="flex h-7 items-center gap-3">
                    <span className="w-[84px] shrink-0 truncate text-small" title={vehicleName(vehicle)}>
                      {vehicleName(vehicle)}
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-[3px] bg-field">
                      <span
                        className={`block h-full rounded-[3px] ${bars[side]}`}
                        style={{ width: `${((value ?? 0) / most) * 100}%` }}
                      />
                    </span>
                    <span className="w-[74px] text-right numbers">
                      {value === null ? 'Not known' : `${number(value, value < 10 ? 3 : 0)}${unit}`}
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <Button look="field" icon={X} onClick={onClose} className="mt-4">
        Stop comparing
      </Button>
    </PreviewPane>
  );
}

/** What is known of a vehicle, the everyday first. */
export function VehicleRows({ vehicle }: { vehicle: Vehicle }) {
  return (
    <Properties
      rows={[
        ['Make', vehicle.make],
        ['Top speed', vehicle.maxSpeed === null ? null : `${number(vehicle.maxSpeed)} km/h`],
        ['Weight', vehicle.mass === null ? null : `${number(vehicle.mass)} kg`],
        ['Gears', vehicle.gears],
        ['Engine force', vehicle.driveForce === null ? null : number(vehicle.driveForce, 3)],
        ['Steering', vehicle.steeringLock === null ? null : `${number(vehicle.steeringLock, 3)} rad`],
        ['Versions', vehicle.configurations],
        ['Colour sets', vehicle.palettes],
        ['Model', vehicle.model, true],
        ['Hash', vehicle.modelHash, true],
        ['Handling', vehicle.handlingName ?? vehicle.handlingId, true],
        ['Wheel', vehicle.rim, true],
        ['Tyre', vehicle.tyre, true],
      ]}
    />
  );
}

function VehiclePane({
  root,
  vehicle,
  onOpen,
  menu,
}: {
  root: string;
  vehicle: Vehicle;
  onOpen: () => void;
  menu: MenuItem[];
}) {
  const { model } = vehicle;
  const glb = useSettled(vehicle.modelHash, model ? () => vehiclePreview(root, model, 0) : null, 400);
  const path = glb.state === 'ready' ? glb.value : null;
  return (
    <PreviewPane
      title={vehicleName(vehicle)}
      note={[vehicle.make, vehicle.model].filter(Boolean).join(', ')}
      onOpen={model ? onOpen : null}
      menu={menu}
      stage={model && <ModelPreview loaded={glb} waiting="Fitting its wheels. The first one takes about 3 minutes…" />}
      action={
        model
          ? {
              label: 'Export',
              icon: Download,
              disabled: !path,
              run: () => path && runExport(() => saveModel(path)),
            }
          : { label: 'Find its files', icon: Search, run: () => undefined, disabled: true }
      }
    >
      <VehicleRows vehicle={vehicle} />
      <p className="pt-3 text-small text-muted">Hold Ctrl and click another one to compare them.</p>
    </PreviewPane>
  );
}
