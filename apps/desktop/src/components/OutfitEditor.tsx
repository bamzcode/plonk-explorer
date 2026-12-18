import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Dices,
  Download,
  FileDown,
  FileUp,
  type LucideIcon,
  PersonStanding,
  Redo2,
  RotateCcw,
  Scissors,
  Trash2,
  Undo2,
} from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { runExport } from '../lib/actions';
import { type CatalogProgress, describeStep, onCatalogProgress } from '../lib/catalog';
import type { Character } from '../lib/characters';
import type { Entry } from '../lib/fs';
import {
  type HairStyle,
  openPreset,
  outfitCandidates,
  outfitHair,
  type OutfitModel,
  outfitPreview,
  type OutfitTools,
  outfitTools,
  outfitWardrobe,
  piecePath,
  saveOutfit,
  savePreset,
  SURE,
} from '../lib/outfits';
import {
  baseSlot,
  begin,
  type Candidate,
  changeCount,
  changeOf,
  edit,
  type Edits,
  type Finish,
  type Hair,
  hairChange,
  hairSlots,
  type Outfit,
  outfitOf,
  presetOf,
  readPreset,
  recolour,
  redo,
  refinish,
  reshape,
  restyle,
  shuffle,
  type SlotChange,
  slotsOf,
  swap,
  takeOff,
  undo,
  variantsOf,
  type Wardrobe,
  wearPreset,
  wornCounts,
} from '../lib/outfitState';
import { CharacterPreview } from './CharacterPreview';
import { kindLabel } from './CharactersView';
import { Name } from './copy';
import { ModelView } from './ModelView';
import { PreviewSection } from './preview';
import { SkeletonLines } from './skeleton';
import { Thumb } from './Thumb';
import { Button, CheckBox, EditedDot, GroupTitle, IconButton, SearchField, Segmented, Select, Slider } from './ui';

type Loaded<T> = { state: 'loading' } | { state: 'ready'; value: T } | { state: 'failed'; error: string };

/** How long edits settle before the look is assembled again. */
const SETTLE = 300;

/** Most pieces listed at once: the search narrows the rest. */
const SHOWN = 200;

const changeLabel: Record<SlotChange, string | null> = {
  same: null,
  swapped: 'Swapped',
  refinished: 'Another colour',
  added: 'Added',
  removed: 'Taken off',
};

/** What the pane edits: the body, a piece's slot, or hair's. */
type Selection = { kind: 'body' } | { kind: 'piece' | 'hair'; slot: string };

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A piece as the file it is, for its picture. */
const pieceEntry = (root: string, piece: { name: string; offset: number }): Entry => ({
  name: piece.name,
  path: piecePath(root, piece),
  kind: 'resource',
  size: 0,
  items: null,
  typeName: 'Drawable',
});

/** `gcweightbelly` as `Belly`. */
function controlLabel(control: string): string {
  const word = control.replace(/^gc(weight|muscle)?/, '');
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * A person dressed piece by piece: pieces swapped for any that fits the same body, their colours and variants, the
 * body itself; edits go back and forth, and the result is exported or kept as a preset.
 */
export function OutfitEditor({ root, character, onBack }: { root: string; character: Character; onBack: () => void }) {
  const [wardrobe, setWardrobe] = useState<Loaded<Wardrobe>>({ state: 'loading' });
  const [progress, setProgress] = useState<CatalogProgress | null>(null);
  useEffect(() => {
    let current = true;
    const stop = onCatalogProgress((step) => current && setProgress(step));
    setWardrobe({ state: 'loading' });
    outfitWardrobe(root, character.name).then(
      (value) => current && setWardrobe({ state: 'ready', value }),
      (error: unknown) => current && setWardrobe({ state: 'failed', error: String(error) }),
    );
    return () => {
      current = false;
      void stop.then((unlisten) => unlisten());
    };
  }, [root, character.name]);

  if (wardrobe.state === 'loading') {
    const name = character.display ?? character.name;
    return (
      <>
        <ModelView path={null} title={name} busy={progress ? describeStep(progress) : 'Reading the outfits…'} />
        <aside
          aria-label={`Details of ${name}`}
          className="w-[352px] shrink-0 border-l border-line p-3.5 max-[1279px]:w-[304px]"
        >
          <h2 className="pt-0.5 text-title font-semibold">{name}</h2>
          <SkeletonLines count={10} className="pt-6" />
        </aside>
      </>
    );
  }
  // Animals, and people no outfit names: their own parts, as they are.
  if (wardrobe.state === 'failed') {
    return <CharacterPreview root={root} character={character} onBack={onBack} />;
  }
  return <Editor key={character.name} root={root} character={character} wardrobe={wardrobe.value} onBack={onBack} />;
}

function Editor({
  root,
  character,
  wardrobe,
  onBack,
}: {
  root: string;
  character: Character;
  wardrobe: Wardrobe;
  onBack: () => void;
}) {
  /** The outfit one started from (an index in the wardrobe), and the edits since. */
  const [base, setBase] = useState(0);
  const start = useMemo(() => {
    const dressed = wardrobe.outfits[base];
    return dressed ? outfitOf(dressed) : { pieces: {}, hair: {}, body: {} };
  }, [wardrobe, base]);
  const [edits, setEdits] = useState<Edits>(() => begin(start));
  const [selected, setSelected] = useState<Selection | null>(null);
  const [showStart, setShowStart] = useState(false);
  const [tools, setTools] = useState<OutfitTools | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [model, setModel] = useState<Loaded<OutfitModel>>({ state: 'loading' });
  /** The last look assembled: it stays on screen while the next one is. */
  const [shown, setShown] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const now = edits.now;
  const looking = showStart ? start : now;

  useEffect(() => {
    let current = true;
    outfitTools(root).then(
      (value) => current && setTools(value),
      (error: unknown) => current && setTools({ palettes: [], hairColours: [], body: [], note: String(error) }),
    );
    const { fit } = wardrobe;
    if (fit) {
      outfitCandidates(root, fit).then(
        (value) => current && setCandidates(value),
        (error: unknown) => current && setWarning(String(error)),
      );
    }
    return () => {
      current = false;
    };
  }, [root, wardrobe]);

  // The look follows the edits once they settle; looks already assembled answer at once.
  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      setModel({ state: 'loading' });
      outfitPreview(root, character.name, wardrobe.fit, looking).then(
        (value) => {
          if (!current) return;
          setModel({ state: 'ready', value });
          setShown(value.model);
        },
        (error: unknown) => current && setModel({ state: 'failed', error: String(error) }),
      );
    }, SETTLE);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [root, character.name, wardrobe.fit, looking]);

  function change(next: Outfit, merge = false) {
    setShowStart(false);
    setEdits((previous) => edit(previous, next, merge));
  }

  function wear(index: number) {
    const dressed = wardrobe.outfits[index];
    if (!dressed) return;
    setBase(index);
    setEdits(begin(outfitOf(dressed)));
    setSelected(null);
    setShowStart(false);
    setWarning(null);
  }

  async function load() {
    try {
      const text = await openPreset();
      if (text === null) return;
      const preset = readPreset(text);
      if (preset.fit && wardrobe.fit && preset.fit !== wardrobe.fit) {
        setWarning(`This look is for another body (${preset.fit}), and ${character.name} is ${wardrobe.fit}.`);
        return;
      }
      const worn = wearPreset(preset, wardrobe, candidates);
      if (Object.keys(worn.outfit.pieces).length === 0) {
        setWarning('None of the pieces of this look are in this copy of the game.');
        return;
      }
      change(worn.outfit);
      setWarning(worn.missing.length > 0 ? `Not in this copy of the game: ${worn.missing.join(', ')}` : null);
    } catch (error) {
      setWarning(error instanceof Error ? error.message : String(error));
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    // A text being typed has its own undo.
    if (event.target instanceof HTMLInputElement && event.target.type === 'text') return;
    if (key === 'z' && !event.shiftKey) setEdits(undo);
    else if (key === 'y' || (key === 'z' && event.shiftKey)) setEdits(redo);
    else return;
    event.preventDefault();
  }

  const changes = changeCount(now, start);
  const name = character.display ?? character.name;
  const dressed = wardrobe.outfits[base];
  const failure = model.state === 'failed' ? model.error : null;
  const missing = model.state === 'ready' ? model.value.missing : [];

  return (
    <div tabIndex={-1} onKeyDown={onKeyDown} className="flex min-w-0 flex-1 outline-none">
      <ModelView
        path={shown}
        title={name}
        person
        busy={model.state === 'loading' ? 'Dressing…' : null}
        banner={shown ? failure : null}
        error={shown ? null : failure}
        tools={
          changes > 0 && (
            <Segmented
              label="Compare"
              options={[
                { id: 'now', label: 'Edited', hint: 'With your changes' },
                { id: 'start', label: 'Original', hint: 'As the game has it' },
              ]}
              value={showStart ? 'start' : 'now'}
              onChange={(value) => setShowStart(value === 'start')}
              className="mr-2"
            />
          )
        }
      />
      <aside
        aria-label={`Details of ${name}`}
        className="flex w-[352px] shrink-0 flex-col border-l border-line max-[1279px]:w-[304px]"
      >
        {selected === null && (
          <>
            <header className="flex items-start gap-1 px-3.5 pt-3.5">
              <div className="min-w-0 flex-1 pt-0.5">
                <h2 className="text-title font-semibold break-words select-text">
                  <Name>{name}</Name>
                </h2>
                <p className="mt-0.5 text-muted">
                  {kindLabel[character.kind]}
                  {changes > 0 && `, ${changes} ${changes === 1 ? 'change' : 'changes'}`}
                </p>
              </div>
              <IconButton icon={ArrowLeft} label="Back to the list (Esc)" size={17} onClick={onBack} />
            </header>
            <div className="px-3.5 pt-3">
              <Select
                label="Outfit"
                value={String(base)}
                onChange={(value) => wear(Number(value))}
                options={wardrobe.outfits.map((outfit, index) => ({
                  id: String(index),
                  label: `${index + 1}. ${outfit.label}`,
                }))}
                className="w-full"
              />
              <div className="-mx-1.5 flex items-center py-1.5">
                <IconButton
                  icon={Undo2}
                  size={17}
                  label="Undo (Ctrl+Z)"
                  disabled={edits.past.length === 0}
                  onClick={() => setEdits(undo)}
                />
                <IconButton
                  icon={Redo2}
                  size={17}
                  label="Redo (Ctrl+Y)"
                  disabled={edits.future.length === 0}
                  onClick={() => setEdits(redo)}
                />
                <IconButton
                  icon={RotateCcw}
                  size={16}
                  label="Back to how the game has it"
                  disabled={changes === 0}
                  onClick={() => change(start)}
                />
                <IconButton
                  icon={Dices}
                  size={17}
                  label="Other clothes at random"
                  disabled={candidates.length === 0}
                  onClick={() => change(shuffle(now, candidates, wardrobe))}
                />
                <span className="flex-1" />
                <IconButton icon={FileUp} size={16} label="Open a saved look" onClick={() => void load()} />
                <IconButton
                  icon={FileDown}
                  size={16}
                  label="Save this look, to open it again later"
                  onClick={() => runExport(() => savePreset(presetOf(character.name, wardrobe.fit, now)))}
                />
              </div>
            </div>
            <div className="min-h-0 flex-1 scroll-y [scrollbar-gutter:auto] border-t border-line p-2">
              <SlotRow
                icon={PersonStanding}
                title="Body"
                note="Weight and muscle"
                change={Object.keys(now.body).length > 0 ? 'Changed' : null}
                onClick={() => setSelected({ kind: 'body' })}
              />
              {hairSlots(now, start).map((id) => (
                <SlotRow
                  key={id}
                  lead={<HairSwatch style={now.hair[id]} tools={tools} />}
                  title={capital(id)}
                  note={now.hair[id]?.name ?? 'None'}
                  change={changeLabel[hairChange(id, now, start)]}
                  onClick={() => setSelected({ kind: 'hair', slot: id })}
                />
              ))}
              {slotsOf(now, start).map((id) => {
                const piece = now.pieces[id];
                const pictured = piece ?? start.pieces[id];
                return (
                  <SlotRow
                    key={id}
                    lead={
                      pictured && (
                        <Thumb
                          root={root}
                          entry={pieceEntry(root, pictured)}
                          className={`size-9 rounded-mini bg-stage ${piece ? '' : 'opacity-35'}`}
                        />
                      )
                    }
                    title={capital(id)}
                    note={piece ? capital(piece.label) : 'Nothing worn'}
                    change={changeLabel[changeOf(id, now, start)]}
                    onClick={() => setSelected({ kind: 'piece', slot: id })}
                  />
                );
              })}
              <div className="flex flex-col gap-1 px-2.5 pt-3 text-small text-muted">
                {warning && <p className="text-danger select-text">{warning}</p>}
                {missing.length > 0 && <p className="text-danger select-text">{missing.join('. ')}</p>}
                {dressed && dressed.strands > 0 && (
                  <p>Some of the hair is not drawn: what it is made of is not known well enough.</p>
                )}
                {dressed && dressed.unresolved > 0 && <p>{dressed.unresolved} items of this outfit were not found.</p>}
              </div>
            </div>
          </>
        )}
        {selected?.kind === 'body' && (
          <BodyPanel
            tools={tools}
            outfit={now}
            preset={dressed?.bodyShape ?? null}
            onBack={() => setSelected(null)}
            onChange={(next, merge) => change(next, merge)}
          />
        )}
        {selected?.kind === 'hair' && (
          <HairPanel
            key={selected.slot}
            root={root}
            slot={selected.slot}
            fit={wardrobe.fit}
            outfit={now}
            tools={tools}
            onBack={() => setSelected(null)}
            onChange={change}
          />
        )}
        {selected?.kind === 'piece' && (
          <PiecePanel
            key={selected.slot}
            root={root}
            slot={selected.slot}
            outfit={now}
            wardrobe={wardrobe}
            candidates={candidates}
            tools={tools}
            onBack={() => setSelected(null)}
            onChange={change}
          />
        )}
        <div className="p-3.5 pt-2">
          <Button
            look="main"
            size="big"
            icon={Download}
            disabled={model.state !== 'ready'}
            title="Saves the model, its hair and its textures to a folder. Blender opens it, bones included"
            onClick={() =>
              model.state === 'ready' && runExport(() => saveOutfit(model.value, `${character.name}_outfit`))
            }
            className="w-full"
          >
            Export
          </Button>
        </div>
      </aside>
    </div>
  );
}

/** One thing that can be changed, and whether it was. */
function SlotRow({
  icon: Icon,
  lead,
  title,
  note,
  change,
  onClick,
}: {
  icon?: LucideIcon;
  lead?: ReactNode;
  title: string;
  note: string;
  change: string | null;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-12 w-full items-center gap-3 rounded-row px-2 text-left hover:bg-hover"
    >
      <span className="grid size-9 shrink-0 place-items-center">
        {Icon ? <Icon size={20} className="text-model" aria-hidden /> : lead}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="flex items-center gap-2">
          {title}
          {change && <EditedDot label={change} />}
        </span>
        <span className="block truncate text-small text-muted" title={note}>
          {note}
        </span>
      </span>
      <ChevronRight size={16} className="text-muted" aria-hidden />
    </button>
  );
}

/** The top of what one thing is changed with: back to all of them, its name, and taking it off. */
function PanelHead({
  title,
  note,
  onBack,
  onTakeOff,
}: {
  title: string;
  note: ReactNode;
  onBack: () => void;
  onTakeOff?: () => void;
}) {
  return (
    <header className="flex items-start gap-1.5 py-3 pr-3.5 pl-2">
      <IconButton icon={ChevronLeft} label="Back to the outfit" onClick={onBack} />
      <div className="min-w-0 flex-1">
        <h2 className="text-path leading-[34px] font-semibold">{title}</h2>
        <p className="truncate text-small text-muted select-text">{note}</p>
      </div>
      {onTakeOff && (
        <Button icon={Trash2} size="small" onClick={onTakeOff} className="mt-0.5">
          Take off
        </Button>
      )}
    </header>
  );
}

/** The body: its sliders, at rest in the middle. */
function BodyPanel({
  tools,
  outfit,
  preset,
  onBack,
  onChange,
}: {
  tools: OutfitTools | null;
  outfit: Outfit;
  preset: string | null;
  onBack: () => void;
  onChange: (outfit: Outfit, merge: boolean) => void;
}) {
  /** The slider being dragged: its moves are one edit. */
  const dragging = useRef<string | null>(null);
  const groups: [string, RegExp][] = [
    ['Weight', /^gcweight/],
    ['Muscle', /^gcmuscle/],
  ];
  const release = () => {
    dragging.current = null;
  };
  return (
    <div className="min-h-0 flex-1 scroll-y [scrollbar-gutter:auto]">
      <PanelHead title="Body" note="Clothes follow its shape" onBack={onBack} />
      <div className="px-3.5 pb-4">
        {tools === null && <SkeletonLines count={8} />}
        {groups.map(([label, pattern]) => (
          <section key={label} className="pb-4" onPointerUp={release} onKeyUp={release}>
            <GroupTitle className="pb-1">{label}</GroupTitle>
            {tools?.body
              .filter(([control]) => pattern.test(control))
              .map(([control, below]) => {
                const value = outfit.body[control] ?? 0;
                return (
                  <div key={control} className="flex h-8 items-center gap-3">
                    <span className="w-20 truncate">{controlLabel(control)}</span>
                    <Slider
                      label={`${label}, ${controlLabel(control)}`}
                      value={value}
                      min={below ? -1 : 0}
                      max={1}
                      step={0.05}
                      shown={`${Math.round(value * 100)}`.padStart(4, '\u2007')}
                      onChange={(next) => {
                        onChange(reshape(outfit, control, next), dragging.current === control);
                        dragging.current = control;
                      }}
                      className="flex-1"
                    />
                  </div>
                );
              })}
          </section>
        ))}
        {preset && (
          <p className="pb-3 text-small text-muted">
            The game gives this outfit the body shape {preset}. What it stands for is not known, so it starts at zero.
          </p>
        )}
        <Button
          icon={RotateCcw}
          look="field"
          disabled={Object.keys(outfit.body).length === 0}
          onClick={() => onChange({ ...outfit, body: {} }, false)}
        >
          Back to zero
        </Button>
      </div>
    </div>
  );
}

const toHex = (colour: [number, number, number]) =>
  `#${colour.map((value) => value.toString(16).padStart(2, '0')).join('')}`;

const pickedRing = 'outline-2 outline-offset-2 outline-accent';

/** The colour of a style: its own, or the two of its preset. */
function HairSwatch({ style, tools }: { style: Hair | undefined; tools: OutfitTools | null }) {
  const preset = style?.preset ? tools?.hairColours.find((item) => item.hash === style.preset) : undefined;
  const own = style?.colour ? toHex(style.colour) : null;
  const [a, b] = preset?.colours ?? [];
  const background = own ?? (a && b ? `linear-gradient(135deg, ${a} 50%, ${b} 50%)` : undefined);
  if (!background) return <Scissors size={18} className={style ? 'text-model' : 'text-muted opacity-50'} aria-hidden />;
  return <span aria-hidden className="size-6 shrink-0 rounded-mini border border-line" style={{ background }} />;
}

/** Hair, brows, lashes or a beard: its style, and its colour. */
function HairPanel({
  root,
  slot,
  fit,
  outfit,
  tools,
  onBack,
  onChange,
}: {
  root: string;
  slot: string;
  fit: string | null;
  outfit: Outfit;
  tools: OutfitTools | null;
  onBack: () => void;
  onChange: (outfit: Outfit, merge?: boolean) => void;
}) {
  const style = outfit.hair[slot];
  const [styles, setStyles] = useState<Loaded<HairStyle[]>>({ state: 'loading' });
  const [guesses, setGuesses] = useState(false);
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (!fit) return;
    let current = true;
    setStyles({ state: 'loading' });
    outfitHair(root, fit).then(
      (value) => current && setStyles({ state: 'ready', value }),
      (error: unknown) => current && setStyles({ state: 'failed', error: String(error) }),
    );
    return () => {
      current = false;
    };
  }, [root, fit]);
  const all = useMemo(
    () => (styles.state === 'ready' ? styles.value.filter((item) => item.part === baseSlot(slot)) : []),
    [styles, slot],
  );
  const matching = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/);
    return all.filter(
      (item) =>
        (guesses || item.confidence >= SURE) &&
        words.every((word) => item.name.includes(word) || item.label.includes(word)),
    );
  }, [all, query, guesses]);
  /** A colour being dragged in the picker is one edit. */
  const picking = useRef(false);

  return (
    <>
      <PanelHead
        title={capital(slot)}
        note={style?.name ?? 'None'}
        onBack={onBack}
        onTakeOff={style && (() => onChange(restyle(outfit, slot, null)))}
      />
      <div className="min-h-0 flex-1 scroll-y [scrollbar-gutter:auto] px-3.5 pb-3">
        {style && (
          <section className="pb-4">
            <GroupTitle className="pb-2">Colour</GroupTitle>
            <div className="flex flex-wrap gap-2 p-0.5" role="group" aria-label="Hair colours">
              {tools?.hairColours.map((item) => {
                const on = !style.colour && style.preset === item.hash;
                return (
                  <button
                    key={item.hash}
                    type="button"
                    aria-pressed={on}
                    aria-label={item.name}
                    title={item.name}
                    onClick={() => onChange(recolour(outfit, slot, { preset: item.hash, colour: null }))}
                    className={`size-6 rounded-mini border border-line ${on ? pickedRing : ''}`}
                    style={{ background: `linear-gradient(135deg, ${item.colours[0]} 50%, ${item.colours[1]} 50%)` }}
                  />
                );
              })}
            </div>
            <label className="mt-2 flex h-[34px] items-center gap-3">
              <span className="flex-1">Any other colour</span>
              <input
                type="color"
                value={style.colour ? toHex(style.colour) : '#3a2a22'}
                onBlur={() => {
                  picking.current = false;
                }}
                onChange={(event) => {
                  const value = Number.parseInt(event.target.value.slice(1), 16);
                  const colour: Hair['colour'] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
                  onChange(recolour(outfit, slot, { preset: style.preset, colour }), picking.current);
                  picking.current = true;
                }}
                className="h-7 w-12 rounded-mini border border-line bg-field p-0.5"
              />
            </label>
          </section>
        )}
        <SearchField value={query} onChange={setQuery} placeholder={`Search ${baseSlot(slot)}`} className="w-full" />
        <div className="py-1.5">
          <CheckBox
            label="Also show uncertain ones"
            hint="Styles whose strands may be those of another one"
            on={guesses}
            onChange={setGuesses}
          />
        </div>
        {!fit && <p className="text-muted">The body this person has is not known.</p>}
        {fit && styles.state === 'loading' && <SkeletonLines count={8} className="pt-2" />}
        {styles.state === 'failed' && <p className="text-danger select-text">{styles.error}</p>}
        {styles.state === 'ready' && matching.length === 0 && (
          <p className="text-muted">{all.length === 0 ? 'Nothing else fits here.' : 'Nothing here matches that.'}</p>
        )}
        {matching.slice(0, SHOWN).map((item) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={item.name === style?.name}
            title={item.name}
            onClick={() => onChange(restyle(outfit, slot, item.name))}
            className={`flex h-[34px] w-full items-center gap-3 rounded-row px-2.5 text-left ${
              item.name === style?.name ? 'bg-selected font-medium' : 'hover:bg-hover'
            }`}
          >
            <span className="min-w-0 flex-1 truncate">{capital(item.label)}</span>
            {item.confidence < SURE && <span className="text-small text-muted">Uncertain</span>}
          </button>
        ))}
      </div>
    </>
  );
}

/** One slot: the piece in it, its variants and tint, and what can take its place. */
function PiecePanel({
  root,
  slot,
  outfit,
  wardrobe,
  candidates,
  tools,
  onBack,
  onChange,
}: {
  root: string;
  slot: string;
  outfit: Outfit;
  wardrobe: Wardrobe;
  candidates: Candidate[];
  tools: OutfitTools | null;
  onBack: () => void;
  onChange: (outfit: Outfit, merge?: boolean) => void;
}) {
  const piece = outfit.pieces[slot];
  const [query, setQuery] = useState('');
  const [everyone, setEveryone] = useState(true);
  const counts = useMemo(() => wornCounts(wardrobe), [wardrobe]);
  const variants = useMemo(() => (piece ? variantsOf(wardrobe, piece.offset) : []), [wardrobe, piece?.offset]);
  const variant = piece ? variants.findIndex((item) => JSON.stringify(item) === JSON.stringify(piece.finish)) : -1;
  const all = useMemo(() => candidates.filter((item) => item.slot === baseSlot(slot)), [candidates, slot]);
  const matching = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/);
    return all.filter(
      (item) =>
        (everyone || counts.has(item.offset)) &&
        words.every((word) => item.name.includes(word) || item.label.toLowerCase().includes(word)),
    );
  }, [all, query, everyone, counts]);

  return (
    <>
      <PanelHead
        title={capital(slot)}
        note={piece ? piece.name : 'Nothing worn'}
        onBack={onBack}
        onTakeOff={piece && (() => onChange(takeOff(outfit, slot)))}
      />
      <div className="min-h-0 flex-1 scroll-y [scrollbar-gutter:auto] px-3.5 pb-3">
        {piece && variants.length > 1 && (
          <section className="pb-4">
            <GroupTitle className="pb-2">Versions in the game</GroupTitle>
            <div className="flex flex-wrap gap-2 p-0.5">
              {variants.map((finish, index) => {
                const colour = swatch(finish, tools);
                return (
                  <button
                    key={JSON.stringify(finish)}
                    type="button"
                    aria-pressed={index === variant}
                    aria-label={`Version ${index + 1}`}
                    title={`Version ${index + 1}`}
                    onClick={() => onChange(refinish(outfit, slot, finish))}
                    className={`grid size-7 place-items-center rounded-mini border border-line text-small numbers ${
                      index === variant ? pickedRing : ''
                    } ${colour ? '' : 'bg-field'}`}
                    style={{ background: colour ?? undefined }}
                  >
                    {colour ? '' : index + 1}
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {piece && (
          <TintSection
            piece={piece.finish}
            tools={tools}
            onChange={(finish, merge) => onChange(refinish(outfit, slot, finish), merge)}
          />
        )}
        <GroupTitle className="pb-2">
          {all.length.toLocaleString('en-US')} {all.length === 1 ? 'piece fits' : 'pieces fit'} here
        </GroupTitle>
        <SearchField value={query} onChange={setQuery} placeholder={`Search ${baseSlot(slot)}`} className="w-full" />
        <div className="py-1.5">
          <CheckBox label="Only from this person’s outfits" on={!everyone} onChange={(on) => setEveryone(!on)} />
        </div>
        {all.length === 0 && (
          <p className="text-muted">
            {wardrobe.fit ? 'Nothing else fits here.' : 'The body this person has is not known.'}
          </p>
        )}
        {all.length > 0 && matching.length === 0 && <p className="text-muted">Nothing here matches that.</p>}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {matching.slice(0, SHOWN).map((item) => {
            const on = item.offset === piece?.offset;
            return (
              <button
                key={item.offset}
                type="button"
                aria-pressed={on}
                title={`${item.name}${item.owner ? `, named after ${item.owner}` : ''}`}
                onClick={() => onChange(swap(outfit, slot, item, wardrobe))}
                className={`flex min-w-0 flex-col rounded-row p-1.5 text-left ${on ? 'bg-selected' : 'hover:bg-hover'}`}
              >
                <Thumb
                  root={root}
                  entry={pieceEntry(root, item)}
                  className="aspect-square w-full rounded-mini bg-stage"
                />
                <span className="mt-1 w-full truncate text-small">{capital(item.label)}</span>
              </button>
            );
          })}
        </div>
        {matching.length > SHOWN && (
          <p className="pt-3 text-small text-muted">
            The first {SHOWN} of {matching.length.toLocaleString('en-US')} are here: search for the others.
          </p>
        )}
      </div>
    </>
  );
}

/** The colour a finish mostly shows, when one is known. */
function swatch(finish: Finish, tools: OutfitTools | null): string | null {
  const colour = finish.colours.find((item) => item !== null);
  if (colour) return `rgb(${colour.join(' ')})`;
  const { tint } = finish;
  if (!tint) return null;
  return tools?.palettes.find((item) => item.hash === tint.palette)?.rows[tint.rows[0]] ?? null;
}

/** The colour of a piece: a palette of the game, and one of its colours. */
function TintSection({
  piece,
  tools,
  onChange,
}: {
  piece: Finish;
  tools: OutfitTools | null;
  onChange: (finish: Finish, merge?: boolean) => void;
}) {
  const { tint } = piece;
  const palettes = tools?.palettes ?? [];
  const palette = palettes.find((item) => item.hash === tint?.palette) ?? null;
  const preset = piece.colours.some((item) => item !== null);
  const first = palettes.find((item) => item.name === 'ped_tint_vstation_generic') ?? palettes[0];
  const offered = palette ?? first;

  /** A tint shows only without preset colours, which win over it. */
  const paint = (hash: string, row: number) =>
    onChange({
      ...piece,
      colours: [],
      tint: { palette: hash, rows: [row, tint?.rows[1] ?? 255, tint?.rows[2] ?? 255] },
    });

  if (!offered) {
    return tools?.note ? (
      <PreviewSection title="Colour">
        <p className="pb-4 text-small text-muted select-text">{tools.note}</p>
      </PreviewSection>
    ) : null;
  }
  return (
    <section className="pb-4">
      <GroupTitle className="pb-2">Colour</GroupTitle>
      <Select
        label="Set of colours"
        value={palette?.hash ?? ''}
        onChange={(hash) => {
          if (hash) paint(hash, tint && tint.rows[0] !== 255 ? tint.rows[0] : 0);
          else onChange({ ...piece, tint: null });
        }}
        options={[
          { id: '', label: 'As it is' },
          ...palettes.map((item) => ({
            id: item.hash,
            label: capital(item.name.replace(/^ped_tint_/, '').replaceAll('_', ' ')),
          })),
        ]}
        className="mb-2 w-full"
      />
      <div
        className="grid max-h-[104px] grid-cols-[repeat(auto-fill,24px)] gap-px overflow-y-auto rounded-mini"
        role="group"
        aria-label="Colours"
      >
        {offered.rows.map((colour, row) => {
          const on = tint?.rows[0] === row && palette !== null;
          return (
            <button
              // oxlint-disable-next-line react/no-array-index-key -- a row is its place in the palette
              key={row}
              type="button"
              aria-pressed={on}
              aria-label={`Colour ${row + 1}, ${colour}`}
              title={colour}
              onClick={() => paint(offered.hash, row)}
              className={`size-6 ${on ? 'outline-2 -outline-offset-3 outline-text' : ''}`}
              style={{ background: colour }}
            />
          );
        })}
      </div>
      {preset && (
        <p className="pt-2 text-small text-muted">It has colours of its own. Picking one here replaces them.</p>
      )}
      {tint && (tint.rows[1] !== 255 || tint.rows[2] !== 255) && (
        <p className="pt-2 text-small text-muted">
          Its second and third colours are kept, but not drawn: how the game mixes them is not known.
        </p>
      )}
    </section>
  );
}
