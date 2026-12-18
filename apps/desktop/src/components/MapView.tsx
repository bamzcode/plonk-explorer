import { ArrowLeft, Box, Crosshair, Layers, Map as MapIcon, Plane, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  at,
  type MapArea,
  mapArea,
  mapGrids,
  mapGround,
  type MapInfo,
  mapInfo,
  mapLights,
  mapPoints,
  mapRoads,
} from '../lib/map';
import type { MapHandle, MapPoints } from '../lib/mapScene';
import { lastView, type WorldStart } from '../lib/worldView';
import { ModelView } from './ModelView';
import { Popover } from './Popover';
import { PreviewPane, Properties } from './preview';
import { SectionGate } from './SectionGate';
import { Button, CheckBox, PageHead } from './ui';
import { useBuilt } from './useBuilt';
import { useSection } from './useSection';
import { WorldView } from './WorldView';

type Layer = 'entities' | 'interiors' | 'roads' | 'lights' | 'ground' | 'grid';

const layerList: { id: Layer; label: string; hint: string }[] = [
  { id: 'entities', label: 'Objects', hint: 'Everything placed on the map: the higher up, the brighter' },
  { id: 'interiors', label: 'Interiors', hint: 'The places one can walk into, as orange squares' },
  { id: 'roads', label: 'Roads and paths', hint: 'Freeways red, main roads amber, streets grey, boat paths blue' },
  { id: 'lights', label: 'Lights', hint: 'Every light outdoors, in its colour' },
  { id: 'ground', label: 'Ground', hint: 'The shape of the ground, lit from the side' },
  { id: 'grid', label: 'Loading grid', hint: 'The blocks the game loads the world by' },
];

/** How far around a point "Around here in 3D" goes, metres. */
const AROUND = 100;

type MapData = { info: MapInfo; points: MapPoints };

/** Everything the map shows: what it places, and the module that draws it. */
async function loadMap(root: string): Promise<MapData> {
  const info = await mapInfo(root);
  const [buffer, scene] = await Promise.all([mapPoints(root), import('../lib/mapScene')]);
  return { info, points: scene.readPoints(buffer) };
}

type Spot = { x: number; y: number };

type Props = {
  root: string;
  filter: string;
  onFilter: (text: string) => void;
  onFind: (model: string) => void;
  /** A point to centre on when the map opens (from an interior), metres. */
  focus: Spot | null;
};

/**
 * The map from above, with everything placed on it; the filter lights up the objects whose name matches, a click shows
 * one. From there one flies over it in 3D, or sees what is around a point.
 */
export function MapView(props: Props) {
  const section = useSection(props.root, () => loadMap(props.root));
  return (
    <SectionGate
      section={section}
      icon={MapIcon}
      title="Reading the map"
      note="The first time, every map file in levels.rpf is read, which takes a few minutes. After that this page opens at once."
      failed="The map could not be read"
    >
      {(data) => <FromAbove {...props} data={data} />}
    </SectionGate>
  );
}

function FromAbove({ root, filter, onFilter, onFind, focus, data }: Props & { data: MapData }) {
  const { info, points } = data;
  const [picked, setPicked] = useState<number | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<MapHandle | null>(null);
  /** Counts the scenes mounted: each one gets its layers anew. */
  const [mounted, setMounted] = useState(0);
  /** Layers put in the scene, or on their way. */
  const layersIn = useRef(new Set<Layer>());
  const [shown, setShown] = useState<ReadonlySet<Layer>>(new Set<Layer>(['entities', 'interiors', 'roads', 'ground']));
  const [busyLayers, setBusyLayers] = useState<ReadonlySet<Layer>>(new Set());
  const [layerError, setLayerError] = useState<string | null>(null);
  /** A place seen in 3D instead of the map, and the world one flies over. */
  const [area, setArea] = useState<Spot | null>(null);
  const [world, setWorld] = useState<WorldStart | null>(null);
  /** Where the map centres when its scene is made anew. */
  const spot = useRef<(Spot & { span: number }) | null>(focus && { ...focus, span: 400 });
  const began = useRef<Spot | null>(null);
  const hidden = area !== null || world !== null;

  useEffect(() => {
    const element = host.current;
    if (!element || hidden) return;
    let disposed = false;
    void import('../lib/mapScene').then(({ mountMap }) => {
      if (disposed) return;
      const interiors = new Float32Array(
        info.interiors.flatMap((interior) => [interior.position[0], interior.position[1]]),
      );
      const view = mountMap(element, points, interiors, setPicked);
      handle.current = view;
      layersIn.current = new Set();
      began.current = view.center();
      if (spot.current) view.focus(spot.current.x, spot.current.y, spot.current.span);
      setMounted((count) => count + 1);
    });
    return () => {
      disposed = true;
      handle.current?.dispose();
      handle.current = null;
    };
  }, [info, points, hidden]);

  useEffect(() => {
    if (!focus) return;
    spot.current = { ...focus, span: 400 };
    setWorld(null);
    setArea(null);
    handle.current?.focus(focus.x, focus.y, 400);
  }, [focus]);

  // Models whose name contains the filter, and how often they stand on the map.
  const matching = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return null;
    const found = new Set<number>();
    info.models.forEach((name, index) => {
      if (name.toLowerCase().includes(needle)) found.add(index);
    });
    return found;
  }, [info, filter]);
  const placed = useMemo(() => {
    if (!matching) return 0;
    let count = 0;
    for (let index = 0; index < points.count; index++) if (matching.has(at(points.models, index))) count++;
    return count;
  }, [points, matching]);

  useEffect(() => {
    for (const { id } of layerList) applyLayer(id, shown.has(id));
  }, [shown, mounted]);
  useEffect(() => handle.current?.highlight(matching), [matching, mounted]);
  useEffect(() => handle.current?.mark(picked), [picked, mounted]);

  /** Shows or takes away a layer; what it is made of is read the first time. */
  function applyLayer(id: Layer, on: boolean) {
    const view = handle.current;
    if (!view) return;
    if (id === 'entities') view.showEntities(on);
    else if (id === 'interiors') view.showInteriors(on);
    else if (!on) {
      if (id === 'roads') view.setRoads(null);
      else if (id === 'lights') view.setLights(null);
      else if (id === 'ground') view.setGround(null);
      else view.setGrid(null);
    } else if (!layersIn.current.has(id)) {
      layersIn.current.add(id);
      setBusyLayers((previous) => new Set(previous).add(id));
      void readLayer(id, view)
        .catch((failure: unknown) => {
          layersIn.current.delete(id);
          setLayerError(String(failure));
        })
        .finally(() => setBusyLayers((previous) => new Set([...previous].filter((other) => other !== id))));
    }
    if (!on) layersIn.current.delete(id);
  }

  async function readLayer(id: Layer, view: MapHandle) {
    // Only while the map it was read for is on screen, and the layer still wanted.
    const wanted = () => handle.current === view && layersIn.current.has(id);
    if (id === 'roads') {
      const buffer = await mapRoads(root);
      if (wanted()) view.setRoads(buffer);
    } else if (id === 'lights') {
      const buffer = await mapLights(root);
      if (wanted()) view.setLights(buffer);
    } else if (id === 'ground') {
      const picture = await mapGround(root);
      if (wanted()) view.setGround(picture);
      else URL.revokeObjectURL(picture.url);
    } else if (id === 'grid') {
      const grids = await mapGrids(root);
      if (wanted()) view.setGrid(grids[0] ?? null);
    }
  }

  function openArea(place: Spot) {
    spot.current = { ...place, span: 600 };
    setArea(place);
  }

  function fly(place: Spot | null) {
    if (!place) return;
    // Where one was last time, unless the map was moved to somewhere.
    const moved = !began.current || Math.hypot(place.x - began.current.x, place.y - began.current.y) > 1;
    setWorld(moved ? place : lastView(root));
  }

  if (world) {
    return (
      <WorldView
        root={root}
        points={points}
        models={info.models}
        start={world}
        onBack={(view) => {
          if (view) spot.current = { x: view.x, y: view.y, span: 1500 };
          setWorld(null);
        }}
        onFind={onFind}
      />
    );
  }
  if (area) return <AreaView root={root} place={area} onBack={() => setArea(null)} />;

  const model = picked === null ? null : (info.models[at(points.models, picked)] ?? null);
  const place = (index: number) => ({ x: at(points.positions, index * 3), y: at(points.positions, index * 3 + 1) });
  const instances =
    picked === null ? 0 : points.models.reduce((sum, value) => sum + (value === at(points.models, picked) ? 1 : 0), 0);
  const [minX, minY, maxX, maxY] = info.summary.bounds;
  const size = `${((maxX - minX) / 1000).toFixed(1)} by ${((maxY - minY) / 1000).toFixed(1)} km`;
  return (
    <>
      <main aria-label="Map" className="flex min-w-0 flex-1 flex-col">
        <PageHead
          title="Map"
          note={
            matching
              ? `${placed.toLocaleString('en-US')} on the map, of ${matching.size.toLocaleString('en-US')} models with that name`
              : `${info.summary.entities.toLocaleString('en-US')} objects over ${size}`
          }
          filter={filter}
          onFilter={onFilter}
          placeholder="Light up a model"
        >
          <Popover icon={Layers} label="Show">
            {layerList.map(({ id, label, hint }) => (
              <CheckBox
                key={id}
                hint={hint}
                on={shown.has(id)}
                onChange={(on) => {
                  setLayerError(null);
                  setShown((previous) =>
                    on ? new Set(previous).add(id) : new Set([...previous].filter((other) => other !== id)),
                  );
                }}
                label={
                  <span className="flex items-center gap-3">
                    <span className="flex-1">{label}</span>
                    {busyLayers.has(id) && <span className="text-small text-muted">Reading…</span>}
                  </span>
                }
              />
            ))}
            {layerError && <p className="pt-2 text-small text-danger select-text">{layerError}</p>}
          </Popover>
          <Button
            icon={Box}
            look="field"
            title={`${AROUND} m around the centre of the map, in 3D. The first time takes a minute or more`}
            onClick={() => {
              const centre = handle.current?.center();
              if (centre) openArea(centre);
            }}
          >
            Around here
          </Button>
        </PageHead>
        {/* Dark in both looks: the pictures of the ground are, and lights on it read best. */}
        <div
          data-theme="dark"
          className="relative mx-3.5 mb-3.5 min-h-0 flex-1 overflow-hidden rounded-sheet bg-stage text-text"
        >
          <div ref={host} className="absolute inset-0" />
          <p className="pointer-events-none absolute bottom-3 left-4 text-small text-muted">
            Drag to move, scroll to zoom, click an object for its details
          </p>
          <Button
            look={model === null ? 'main' : 'field'}
            size="big"
            icon={Plane}
            onClick={() => fly(handle.current?.center() ?? null)}
            className={`absolute! right-3 bottom-3 ${model === null ? '' : 'bg-pop-solid'}`}
          >
            Fly over it
          </Button>
        </div>
      </main>
      {picked !== null && model !== null && (
        <PreviewPane
          title={model}
          note="Object on the map"
          action={{ label: 'Find its file', icon: Search, run: () => onFind(model) }}
        >
          <Properties
            rows={[
              [
                'Place',
                Object.values(place(picked))
                  .map((value) => value.toFixed(1))
                  .join(', '),
              ],
              ['Height', `${at(points.positions, picked * 3 + 2).toFixed(1)} m`],
              ['On the map', `${instances.toLocaleString('en-US')} ${instances === 1 ? 'time' : 'times'}`],
            ]}
          />
          <div className="-mx-2 flex flex-col items-start pt-2">
            <Button
              icon={Crosshair}
              onClick={() => {
                const { x, y } = place(picked);
                handle.current?.focus(x, y, 200);
              }}
            >
              Zoom in on it
            </Button>
            <Button icon={Box} onClick={() => openArea(place(picked))}>
              See around it in 3D
            </Button>
            <Button icon={Plane} onClick={() => setWorld(place(picked))}>
              Fly from there
            </Button>
          </div>
        </PreviewPane>
      )}
    </>
  );
}

/** What stands around a point, put together in 3D. */
function AreaView({ root, place, onBack }: { root: string; place: Spot; onBack: () => void }) {
  const key = `${place.x}:${place.y}`;
  const built = useBuilt<MapArea>(key, key, () => mapArea(root, place.x, place.y, AROUND));
  const area = built.value;
  const title = `Around ${place.x.toFixed(0)}, ${place.y.toFixed(0)}`;
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PageHead
        title={title}
        note={
          area
            ? `${area.entities.toLocaleString('en-US')} objects, ${area.models.toLocaleString('en-US')} different models`
            : 'The first time, every model here is read. It takes a minute or more.'
        }
      >
        <Button icon={ArrowLeft} look="field" onClick={onBack}>
          Back to the map
        </Button>
      </PageHead>
      <div className="-mt-3.5 flex min-h-0 flex-1">
        <ModelView
          path={area?.manifest ?? null}
          title={title}
          busy={built.busy ? 'Putting this place together…' : null}
          banner={area?.missing ? `${area.missing} objects are left out: their models were not found.` : null}
          error={built.error}
        />
      </div>
    </div>
  );
}
