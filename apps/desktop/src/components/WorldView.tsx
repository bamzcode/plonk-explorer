import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight, Copy, Minus, Plus, Search, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { copyText } from '../lib/actions';
import { type CatalogProgress, describeStep, onCatalogProgress } from '../lib/catalog';
import {
  mapCell,
  mapLights,
  mapRoads,
  mapShape,
  mapShapes,
  mapWeathers,
  type ShapeKind,
  worldModels,
  worldTextures,
  worldTree,
} from '../lib/map';
import type { MapPoints } from '../lib/mapScene';
import { forgetPlace, placeText, readPlace, savedPlaces, savePlace } from '../lib/savedPlaces';
import { toast } from '../lib/toast';
import { type Weather, weatherLabel } from '../lib/weather';
import { countModels, findModels, groundNear, placementsOf } from '../lib/worldFind';
import type { Picked, WorldHandle, WorldMode, WorldStatus } from '../lib/worldScene';
import { readTree } from '../lib/worldTree';
import { keepLastView, type WorldStart } from '../lib/worldView';
import { CaptureButtons } from './CaptureButtons';
import { Name } from './copy';
import { ProgressBar } from './LoadingPanel';
import { Properties } from './preview';
import { Button, CheckBox, GroupTitle, IconButton, SearchField, Segmented, Select, Slider } from './ui';

const presets: [string, number][] = [
  ['Dawn', 6],
  ['Morning', 9],
  ['Noon', 12.5],
  ['Afternoon', 15.5],
  ['Sunset', 19.2],
  ['Night', 22.5],
];

type WorldLayer = 'roads' | 'lights' | ShapeKind;

const layerList: { id: WorldLayer; label: string; hint: string }[] = [
  { id: 'roads', label: 'Roads and paths', hint: 'Freeways red, main roads amber, streets grey, boat paths blue' },
  { id: 'lights', label: 'Lights', hint: 'Every light outdoors, in its colour; they show at dusk and by night' },
  {
    id: 'collision',
    label: 'What is solid',
    hint: 'What stops people and cars, one colour for each surface. The first time takes a few minutes',
  },
  {
    id: 'navigation',
    label: 'Where people walk',
    hint: 'The ground people in the game find their way on. The first time takes a few minutes',
  },
];

const compass = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

const modes: { id: WorldMode; label: string; hint: string }[] = [
  { id: 'lit', label: 'Textured', hint: 'As it is meant to look' },
  { id: 'clay', label: 'Clay', hint: 'Only its shapes, in one colour' },
  { id: 'wireframe', label: 'Wires', hint: 'The edges of its triangles' },
];

/**
 * The world in 3D, flown through freely, in the spirit of CodeWalker: the whole map at once through the game's own
 * stand-ins, sharper and sharper around the camera; the panel beside it sets the hour, the weather, what is shown and how
 * one moves.
 */
export function WorldView({
  root,
  points,
  models,
  start,
  onBack,
  onFind,
}: {
  root: string;
  points: MapPoints;
  /** Names of the models `points` place. */
  models: string[];
  start: WorldStart;
  /** Back to the map, with where one was. */
  onBack: (view: WorldStart | null) => void;
  onFind: (model: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const handle = useRef<WorldHandle | null>(null);
  const [status, setStatus] = useState<WorldStatus | null>(null);
  const [hour, setHour] = useState(10.5);
  const [water, setWater] = useState(true);
  const [shadows, setShadows] = useState(true);
  const [walking, setWalking] = useState(false);
  const [speed, setSpeed] = useState(25);
  const [detail, setDetail] = useState(1);
  const [target, setTarget] = useState('');
  const [mode, setMode] = useState<WorldMode>('lit');
  const [weathers, setWeathers] = useState<Weather[]>([]);
  /** Its name; empty is a plain clear sky. */
  const [weather, setWeather] = useState('Sunny');
  const [layers, setLayers] = useState<ReadonlySet<WorldLayer>>(new Set());
  const [busyLayers, setBusyLayers] = useState<ReadonlySet<WorldLayer>>(new Set());
  const [layerError, setLayerError] = useState<string | null>(null);
  const [progress, setProgress] = useState<CatalogProgress | null>(null);
  const [query, setQuery] = useState('');
  /** Where the model being looked for stands, and which of these places one is at. */
  const [found, setFound] = useState<{
    name: string;
    places: { x: number; y: number; z: number }[];
    at: number;
  } | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [places, setPlaces] = useState(() => savedPlaces(root));

  /** Whether the world's tree is there; before, what is being read. */
  const [tree, setTree] = useState<{ state: 'loading' } | { state: 'ready' } | { state: 'failed'; error: string }>({
    state: 'loading',
  });
  /** Counts the views mounted: each gets the settings anew. */
  const [mounted, setMounted] = useState(0);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let disposed = false;
    void import('../lib/worldScene').then(({ mountWorld }) => {
      if (disposed) return;
      handle.current = mountWorld(
        element,
        {
          models: (keys, farOnes) => worldModels(root, keys, farOnes),
          textures: (keys) => worldTextures(root, keys),
          cell: (column, row, size, detailOf) => mapCell(root, column, row, size, detailOf),
          groundAt: (x, y) => groundNear(points.positions, x, y),
        },
        setStatus,
        setPicked,
        start,
      );
      setMounted((count) => count + 1);
      setTree({ state: 'loading' });
      worldTree(root).then(
        (buffer) => {
          if (disposed) return;
          handle.current?.setTree(readTree(buffer));
          setTree({ state: 'ready' });
        },
        (error: unknown) => !disposed && setTree({ state: 'failed', error: String(error) }),
      );
    });
    return () => {
      disposed = true;
      const view = handle.current?.view();
      if (view) keepLastView(root, view);
      handle.current?.dispose();
      handle.current = null;
    };
  }, [root, points, start]);

  useEffect(() => handle.current?.setTime(hour), [hour, mounted]);
  useEffect(() => handle.current?.setWater(water), [water, mounted]);
  useEffect(() => handle.current?.setShadows(shadows), [shadows, mounted]);
  useEffect(() => handle.current?.setSpeed(speed), [speed, mounted]);
  useEffect(() => handle.current?.setDetail(detail), [detail, mounted]);

  useEffect(() => handle.current?.setMode(mode), [mode, mounted]);
  useEffect(
    () => handle.current?.setWeather(weathers.find((item) => item.name === weather) ?? null),
    [weather, weathers, mounted],
  );
  useEffect(() => {
    let current = true;
    mapWeathers(root).then(
      (list) => current && setWeathers(list),
      (error: unknown) => current && setLayerError(String(error)),
    );
    const stop = onCatalogProgress((step) => current && setProgress(step));
    return () => {
      current = false;
      void stop.then((unlisten) => unlisten());
    };
  }, [root]);

  const counts = useMemo(() => countModels(points.models, models.length), [points, models]);
  const matches = useMemo(() => findModels(models, counts, query, 12), [models, counts, query]);

  /** Looks at a placement from a little above and to the south. */
  function goTo(place: { x: number; y: number; z: number }) {
    handle.current?.teleport(place.x, place.y - 12, { z: place.z + 5, yaw: 0, pitch: -0.3 });
  }

  function look(index: number, name: string) {
    const view = handle.current?.view();
    if (!view) return;
    const list = placementsOf(points.positions, points.models, index, view);
    const first = list[0];
    if (!first) return;
    setFound({ name, places: list, at: 0 });
    setQuery('');
    goTo(first);
  }

  function step(by: number) {
    if (!found) return;
    const next = (found.at + by + found.places.length) % found.places.length;
    const place = found.places[next];
    if (!place) return;
    setFound({ ...found, at: next });
    goTo(place);
  }

  async function toggle(id: WorldLayer, on: boolean) {
    setLayers((previous) => new Set(on ? [...previous, id] : [...previous].filter((other) => other !== id)));
    const view = handle.current;
    if (!view) return;
    if (!on) {
      if (id === 'roads') view.setRoads(null);
      else if (id === 'lights') view.setLights(null);
      else view.setShapes(id, null, () => Promise.resolve(null));
      return;
    }
    setBusyLayers((previous) => new Set([...previous, id]));
    setLayerError(null);
    try {
      if (id === 'roads') view.setRoads(await mapRoads(root));
      else if (id === 'lights') view.setLights(await mapLights(root));
      else view.setShapes(id, await mapShapes(root, id), (shape) => mapShape(root, id, shape.offset));
    } catch (error) {
      setLayerError(String(error));
      setLayers((previous) => new Set([...previous].filter((other) => other !== id)));
    } finally {
      setBusyLayers((previous) => new Set([...previous].filter((other) => other !== id)));
      setProgress(null);
    }
  }

  /** On the ground, held by the collision: the first time finds where each piece lies (a few minutes). */
  async function toggleWalking(on: boolean) {
    setWalking(on);
    const view = handle.current;
    if (!view) return;
    if (!on) {
      view.setWalking(null, () => Promise.resolve(null));
      return;
    }
    setLayerError(null);
    try {
      view.setWalking(await mapShapes(root, 'collision'), (shape) => mapShape(root, 'collision', shape.offset));
    } catch (error) {
      setLayerError(String(error));
      setWalking(false);
    } finally {
      setProgress(null);
    }
  }

  function teleport() {
    const place = readPlace(target);
    if (place) handle.current?.teleport(place.x, place.y, place);
    else if (target.trim()) toast('Type a place as x, y or x, y, z', { tone: 'problem' });
  }

  function keep() {
    const view = handle.current?.view();
    if (!view) return;
    const name = target.trim() && !readPlace(target) ? target.trim() : `${view.x.toFixed(0)}, ${view.y.toFixed(0)}`;
    setPlaces(savePlace(root, { name, ...view }));
    setTarget('');
    toast(`Kept ${name}`);
  }

  const clock = `${String(Math.floor(hour) % 24).padStart(2, '0')}:${String(Math.round((hour % 1) * 60) % 60).padStart(2, '0')}`;
  const here = () => handle.current?.view() ?? null;
  return (
    <>
      <main aria-label="World" className="flex min-w-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center gap-2 px-3.5 pt-3.5 pb-2.5">
          <Button icon={ArrowLeft} look="field" onClick={() => onBack(here())}>
            Map
          </Button>
          <div className="relative min-w-0 flex-1">
            <SearchField
              value={query}
              onChange={setQuery}
              onEnter={() => {
                const first = matches[0];
                if (first) look(first.index, first.name);
              }}
              placeholder="Go to an object by its name"
              className="w-full"
            />
            {matches.length > 0 && (
              <ul className="pk-pop absolute top-full left-0 z-30 mt-1.5 w-full min-w-[280px] p-1.5">
                {matches.map((item) => (
                  <li key={item.index}>
                    <button
                      type="button"
                      onClick={() => look(item.index, item.name)}
                      className="flex h-[34px] w-full items-center gap-3 rounded-row px-2.5 hover:bg-hover"
                    >
                      <span className="min-w-0 flex-1 truncate">{item.name}</span>
                      <span className="text-small text-muted numbers">
                        {item.count.toLocaleString('en-US')} {item.count === 1 ? 'place' : 'places'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <CaptureButtons view={() => handle.current?.capturable ?? null} name="world" />
        </header>
        <div className="relative mx-3.5 mb-3.5 min-h-0 flex-1 overflow-hidden rounded-sheet bg-stage">
          <div ref={host} className="absolute inset-0" />
          {found && (
            <div className="pk-pop absolute top-3 left-3 flex h-[38px] max-w-[70%] items-center gap-1 rounded-button! pr-1 pl-3.5">
              <span className="min-w-0 truncate" title={found.name}>
                {found.name}
              </span>
              <span className="shrink-0 px-2 text-small text-muted numbers">
                {(found.at + 1).toLocaleString('en-US')} of {found.places.length.toLocaleString('en-US')}
              </span>
              <IconButton icon={ChevronLeft} size={16} label="The place before" onClick={() => step(-1)} />
              <IconButton icon={ChevronRight} size={16} label="The next place" onClick={() => step(1)} />
              <IconButton icon={X} size={16} label="Stop looking for it" onClick={() => setFound(null)} />
            </div>
          )}
          {tree.state !== 'ready' && (
            <div
              role="status"
              className="pk-pop absolute top-1/2 left-1/2 w-[380px] max-w-[90%] -translate-x-1/2 -translate-y-1/2 p-5"
            >
              <h2 className="text-path font-semibold">
                {tree.state === 'failed' ? 'The world could not be shown' : 'Building the world'}
              </h2>
              {tree.state === 'failed' ? (
                <p className="mt-1.5 text-danger select-text">{tree.error}</p>
              ) : (
                <>
                  <p className="mt-1.5 mb-4 text-muted">
                    {progress ? describeStep(progress) : 'Finding what to show from afar. Only the first time is slow.'}
                  </p>
                  <ProgressBar ratio={progress && progress.total > 0 ? progress.done / progress.total : null} />
                </>
              )}
            </div>
          )}
          {status && (
            <div className="absolute bottom-3 left-3 rounded-button bg-pop-solid px-3.5 py-2 text-small text-muted numbers">
              <span className="text-text">
                {status.x.toFixed(0)}, {status.y.toFixed(0)}, {status.z.toFixed(0)}
              </span>
              , facing {compass[Math.round(status.heading / 45) % 8]}
              {status.waiting > 0 && `, ${status.waiting} models to come`}
              {status.error && <p className="max-w-80 truncate text-danger">{status.error}</p>}
            </div>
          )}
        </div>
      </main>
      <aside aria-label="World settings" className="flex w-[300px] shrink-0 flex-col border-l border-line">
        <div className="min-h-0 flex-1 scroll-y [scrollbar-gutter:auto] px-4 pb-4">
          {picked && (
            <section aria-label="Object" className="border-b border-line pt-3.5 pb-4">
              <header className="flex items-start gap-1 pb-2">
                <div className="min-w-0 flex-1 pt-0.5">
                  <h2 className="text-path font-semibold break-words select-text">
                    <Name>{picked.name}</Name>
                  </h2>
                  <p className="text-muted">
                    {{ high: 'Object, up close', low: 'Simpler stand-in', far: 'Stand-in for far away' }[picked.detail]}
                  </p>
                </div>
                <IconButton
                  icon={X}
                  size={16}
                  label="Close"
                  onClick={() => {
                    setPicked(null);
                    handle.current?.unpick();
                  }}
                />
              </header>
              <Properties
                rows={[
                  ['Place', [picked.x, picked.y, picked.z].map((value) => value.toFixed(1)).join(', ')],
                  ['Distance', `${picked.distance.toFixed(0)} m`],
                ]}
              />
              <Button look="main" icon={Search} onClick={() => onFind(picked.name)} className="mt-3 w-full">
                Find its file
              </Button>
            </section>
          )}
          <Group title="Sky" aside={clock}>
            <Slider label="Time of day" value={hour} min={0} max={24} step={0.1} onChange={setHour} />
            <div className="grid grid-cols-3 gap-1 pt-2.5 pb-3">
              {presets.map(([label, value]) => (
                <Button
                  key={label}
                  size="small"
                  look={hour === value ? 'field' : 'plain'}
                  aria-pressed={hour === value}
                  onClick={() => setHour(value)}
                  className="px-1!"
                >
                  {label}
                </Button>
              ))}
            </div>
            <Select
              label="Weather"
              value={weather}
              onChange={setWeather}
              options={[
                { id: '', label: 'Plain sky' },
                ...weathers.map((item) => ({ id: item.name, label: weatherLabel(item.name) })),
              ]}
              className="w-full"
            />
          </Group>
          <Group title="Look">
            <Segmented label="Look" options={modes} value={mode} onChange={setMode} className="mb-2 flex" />
            <CheckBox label="Sea" on={water} onChange={setWater} />
            <CheckBox
              label="Shadows"
              hint="The shadows of the sun near the camera"
              on={shadows}
              onChange={setShadows}
            />
            {layerList.map(({ id, label, hint }) => (
              <CheckBox
                key={id}
                hint={hint}
                on={layers.has(id)}
                disabled={busyLayers.has(id)}
                onChange={(on) => void toggle(id, on)}
                label={
                  <span className="flex gap-3">
                    <span className="flex-1">{label}</span>
                    {busyLayers.has(id) && <span className="text-small text-muted">Reading…</span>}
                  </span>
                }
              />
            ))}
            {busyLayers.size > 0 && progress && <p className="pt-1 text-small text-muted">{describeStep(progress)}</p>}
            {layerError && <p className="pt-1 text-small text-danger select-text">{layerError}</p>}
            <div className="flex items-center gap-1 pt-1.5" title="How far around things are shown in full detail">
              <span className="flex-1">Detail</span>
              <IconButton
                icon={Minus}
                size={15}
                label="Less detail, faster"
                disabled={detail <= 0.5}
                onClick={() => setDetail(Math.max(detail - 0.25, 0.5))}
              />
              <span className="w-12 text-center numbers">{Math.round(detail * 100)}%</span>
              <IconButton
                icon={Plus}
                size={15}
                label="More detail, slower"
                disabled={detail >= 3}
                onClick={() => setDetail(Math.min(detail + 0.25, 3))}
              />
            </div>
          </Group>
          <Group title="Moving around" aside={`${speed.toFixed(0)} m/s`}>
            <Slider label="Speed" value={speed} min={2} max={300} step={1} onChange={setSpeed} />
            <div className="pt-2">
              <CheckBox
                label="On foot"
                hint="Walks on the ground and is stopped by walls. The first time takes a few minutes"
                on={walking}
                onChange={(on) => void toggleWalking(on)}
              />
            </div>
            <p className="pt-1.5 text-small text-muted">
              Drag to look. W, A, S and D move, Space and C go up and down, Shift is faster, and scrolling sets the
              speed.
            </p>
          </Group>
          <Group title="Places">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                teleport();
              }}
              className="flex items-center gap-1"
            >
              <span className="pk-field min-w-0 flex-1">
                <input
                  aria-label="Go to a place"
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                  placeholder="x, y, z or a name to keep"
                  title="Enter goes to a place typed as x, y, z"
                  spellCheck={false}
                />
              </span>
              <IconButton icon={Bookmark} size={17} label="Keep this view, under the name typed" onClick={keep} />
              <IconButton
                icon={Copy}
                size={16}
                label="Copy this view, to paste here later"
                onClick={() => {
                  const view = here();
                  if (view) void copyText(placeText(view));
                }}
              />
            </form>
            <ul className="pt-1.5">
              {places.map((place) => (
                <li key={place.name} className="group/place flex items-center rounded-row hover:bg-hover">
                  <button
                    type="button"
                    title={placeText(place)}
                    onClick={() => handle.current?.teleport(place.x, place.y, place)}
                    className="h-[34px] min-w-0 flex-1 truncate rounded-row px-2.5 text-left"
                  >
                    {place.name}
                  </button>
                  <IconButton
                    icon={Trash2}
                    size={15}
                    label={`Forget ${place.name}`}
                    onClick={() => setPlaces(forgetPlace(root, place.name))}
                    className="text-muted opacity-0 group-hover/place:opacity-100 focus-visible:opacity-100"
                  />
                </li>
              ))}
            </ul>
          </Group>
        </div>
      </aside>
    </>
  );
}

function Group({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line py-4 last:border-b-0">
      <div className="flex items-center pb-2">
        <GroupTitle className="flex-1">{title}</GroupTitle>
        {aside && <span className="numbers">{aside}</span>}
      </div>
      {children}
    </section>
  );
}
