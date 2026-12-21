import { open } from '@tauri-apps/plugin-dialog';
import { Database, FolderOpen, FolderSearch } from 'lucide-react';
import { Activity, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ContextMenu } from './components/ContextMenu';
import { DocumentView } from './components/DocumentView';
import { TurnOnEditing, UnsavedChanges } from './components/EditDialogs';
import { EntryPane } from './components/EntryPane';
import { ErrorPanel } from './components/ErrorPanel';
import { ExportDialog } from './components/ExportDialog';
import { FilesPage, type Picks } from './components/FilesPage';
import { FolderTree } from './components/FolderTree';
import { Guard } from './components/Guard';
import { HashDialog } from './components/HashDialog';
import { HelpDialog } from './components/HelpDialog';
import { HomePage } from './components/HomePage';
import { LabelDialog } from './components/LabelDialog';
import { ManyPane } from './components/ManyPane';
import { ScanPanel } from './components/ScanPanel';
import { SearchPalette } from './components/SearchPalette';
import { type SectionActions, SectionItem, SectionPage } from './components/SectionPages';
import { Sidebar, type SidebarPage } from './components/Sidebar';
import { ListSkeleton } from './components/skeleton';
import { StatusBar } from './components/StatusBar';
import { TitleBar } from './components/TitleBar';
import { Toasts } from './components/Toasts';
import { type ListLook, type PathStep, Toolbar } from './components/Toolbar';
import { useEdits } from './components/useEdits';
import { useIndex } from './components/useIndex';
import { useListings } from './components/useListings';
import { Welcome } from './components/Welcome';
import { reveal } from './lib/actions';
import { describe } from './lib/describe';
import { changeFile, refreshMods, saveChanges, undoChange } from './lib/edits';
import { entryMenu, type MenuAt, type MenuItem } from './lib/entryMenu';
import {
  addRecent,
  asEntry,
  type Favourite,
  favourites as favouritesOf,
  knownGames,
  recent as recentOf,
  rememberGame,
  toggleFavourite,
} from './lib/favourites';
import { formatSize } from './lib/format';
import { type Entry, isArchivePath, type Listing, listDir } from './lib/fs';
import { searchIndex } from './lib/index';
import { fileKey } from './lib/labels';
import type { Interior } from './lib/map';
import { modFileName } from './lib/modName';
import {
  foldersTo,
  type History,
  holderOf,
  itemName,
  listOf,
  type Place,
  type Section,
  sectionOf,
  type SectionPlace,
  sectionRoot,
  upFrom,
  visit,
} from './lib/places';
import { fileManager } from './lib/platform';
import type { ModelStats } from './lib/scene';
import { sectionInfo, sections } from './lib/sections';
import { appReady } from './lib/splash';
import { splitPath, toast, toastProblem } from './lib/toast';
import { isList } from './lib/types';
import { destroyWindow, onClose } from './lib/window';

const lastFolderKey = 'plonk.lastGameFolder';
const lookKey = 'plonk.look';

type Tab = { id: number; history: History };

const HOME: Place = { kind: 'home' };
const noPicks: Picks = { current: null, picked: new Set() };
const onlyPick = (path: string): Picks => ({ current: path, picked: new Set([path]) });

/** The one list a place of the explorer rests on, as a key; null elsewhere. */
function listKeyOf(place: Place): string | null {
  const list = listOf(place);
  if (!list) return null;
  return list.kind === 'list' ? list.path : `search:${list.query}`;
}

/** Whether a key press belongs to what has the focus (a text being typed, the code editor, a dialog). */
function typing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest('input:not([type="checkbox"]), textarea, select, .monaco-editor, dialog, [role="menu"]') !== null)
  );
}

/** What is open over the app. */
type Over =
  | { kind: 'help' }
  | { kind: 'hash' }
  | { kind: 'search'; query: string }
  | { kind: 'export'; entries: Entry[] }
  | { kind: 'label'; entry: Entry }
  | { kind: 'turnOn' }
  /** Unsaved changes are in the way of `then`. */
  | { kind: 'unsaved'; then: () => void };

export function App() {
  const [root, setRoot] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [tabs, setTabs] = useState<Tab[]>([{ id: 1, history: { stack: [HOME], index: 0 } }]);
  const [active, setActive] = useState(1);
  const nextTab = useRef(2);
  const index = useIndex(root);
  const { states, read, need, restart } = useListings(root, () => void index.refresh());
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [sidebar, setSidebar] = useState<SidebarPage>('files');
  const [look, setLook] = useState<ListLook>(() => (localStorage.getItem(lookKey) === 'grid' ? 'grid' : 'list'));
  /** What is picked in each list, per tab, for coming back to it. */
  const [picks, setPicks] = useState<Readonly<Record<string, Picks>>>({});
  /** What is typed in the filter of each list (per tab) and of each section. */
  const [filters, setFilters] = useState<Readonly<Record<string, string>>>({});
  const [shown, setShown] = useState(0);
  const [favourites, setFavourites] = useState<Favourite[]>([]);
  const [recent, setRecent] = useState<Favourite[]>([]);
  /** Sections opened since the folder was: they stay mounted, with what is selected and scrolled in them. */
  const [visited, setVisited] = useState<ReadonlySet<Section>>(new Set());
  const [mapFocus, setMapFocus] = useState<{ x: number; y: number } | null>(null);
  const [menu, setMenu] = useState<MenuAt | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const [over, setOver] = useState<Over | null>(null);
  const close = () => setOver(null);
  const [editing, setEditing] = useState(false);
  const [stats, setStats] = useState<ModelStats | null>(null);
  const edits = useEdits();

  const tab = tabs.find(({ id }) => id === active) ?? tabs[0];
  const history = tab?.history ?? { stack: [HOME], index: 0 };
  const place = history.stack[history.index] ?? HOME;
  const section = sectionOf(place);
  const list = listOf(place);
  const listKey = listKeyOf(place);
  const state = list?.kind === 'list' ? states[list.path] : undefined;
  const listing = state?.state === 'ready' ? state.listing : null;
  const entries = useMemo(() => {
    if (list?.kind === 'search') return list.entries;
    return listing?.entries ?? [];
  }, [list, listing]);

  // ---- Moving around ----

  function setHistory(change: (history: History) => History, id = active) {
    setTabs((previous) => previous.map((one) => (one.id === id ? { ...one, history: change(one.history) } : one)));
  }

  function pickIn(key: string, next: Picks, id = active) {
    setPicks((previous) => ({ ...previous, [`${id}:${key}`]: next }));
  }

  /** What every arrival at a place needs: its section kept, the folders over it open in the tree. */
  function arrive(target: Place) {
    if (target.kind === 'section') {
      setVisited((previous) => new Set(previous).add(target.section));
      setSidebar('library');
    }
    const to = listOf(target);
    if (!to) return;
    setSidebar('files');
    if (to.kind === 'list' && root) {
      const over = foldersTo(root, to.path);
      setOpened((previous) => new Set([...previous, ...over, ...(to.path === root ? [] : [to.path])]));
      for (const folder of over) need(folder);
    }
  }

  function go(target: Place, select: string | null = null) {
    const key = listKeyOf(target);
    if (select && key) pickIn(key, onlyPick(select));
    arrive(target);
    // Going where one already is adds no step to come back through.
    const same = target.kind === place.kind && target.kind !== 'section' && target.kind !== 'viewer' && key === listKey;
    if (!same) setHistory((previous) => visit(previous, target));
  }

  function travel(step: -1 | 1) {
    const target = history.stack[history.index + step];
    if (!target) return;
    arrive(target);
    setHistory((previous) => ({ ...previous, index: previous.index + step }));
  }

  function openTab(target: Place, select: string | null = null) {
    const id = nextTab.current;
    nextTab.current += 1;
    const key = listKeyOf(target);
    if (select && key) pickIn(key, onlyPick(select), id);
    arrive(target);
    setTabs((previous) => [...previous, { id, history: { stack: [target], index: 0 } }]);
    setActive(id);
  }

  function closeTab(id: number) {
    const at = tabs.findIndex((one) => one.id === id);
    const left = tabs.filter((one) => one.id !== id);
    const belongs = (key: string) => key.startsWith(`${id}:`);
    const without = <T,>(record: Readonly<Record<string, T>>) =>
      Object.fromEntries(Object.entries(record).filter(([key]) => !belongs(key)));
    setPicks(without);
    setFilters(without);
    if (left.length === 0) {
      // The last tab goes back to the start: closing the window is another button.
      setTabs([{ id, history: { stack: [HOME], index: 0 } }]);
      return;
    }
    setTabs(left);
    if (id === active) setActive((left[at] ?? left[at - 1] ?? left[0])?.id ?? active);
  }

  // Back to a list: it is read if it is not known, and folders are read again quietly, as files come and go.
  useEffect(() => {
    if (!root || list?.kind !== 'list') return;
    if (isArchivePath(list.path)) need(list.path);
    else void read(list.path);
  }, [root, list?.kind === 'list' ? list.path : null, active]);

  // ---- The game folder ----

  async function openGame(path: string) {
    let first: Listing;
    try {
      first = await listDir(path, path);
    } catch (error) {
      setProblem(String(error));
      if (root) toastProblem(error);
      if (localStorage.getItem(lastFolderKey) === path) localStorage.removeItem(lastFolderKey);
      return;
    }
    localStorage.setItem(lastFolderKey, first.path);
    rememberGame(first.path);
    restart(first.path, first);
    const id = nextTab.current;
    nextTab.current += 1;
    setTabs([{ id, history: { stack: [HOME], index: 0 } }]);
    setActive(id);
    setProblem(null);
    setName(first.crumbs[0]?.name ?? splitPath(first.path).name);
    setOpened(new Set());
    setPicks({});
    setFilters({});
    setVisited(new Set());
    setMapFocus(null);
    setSidebar('files');
    setFavourites(favouritesOf(first.path));
    setRecent(recentOf(first.path));
    setRoot(first.path);
    refreshMods(first.path).catch(toastProblem);
  }

  /** Does `then` at once, or once the changes that it would lose are settled. */
  function settled(then: () => void) {
    if (edits.changes.size === 0) then();
    else setOver({ kind: 'unsaved', then });
  }

  function chooseGame() {
    settled(() => {
      void open({ directory: true, title: 'Choose the game folder' }).then((path) => {
        if (typeof path === 'string') void openGame(path);
      });
    });
  }

  useEffect(() => {
    const last = localStorage.getItem(lastFolderKey);
    // The loading screen leaves once the last game is open again, and drawn.
    const drawn = () => requestAnimationFrame(() => requestAnimationFrame(appReady));
    if (last) void openGame(last).finally(drawn);
    else drawn();
    // The editor and the 3D view load on first use; fetched once the app has settled, they open without a wait.
    const timer = window.setTimeout(() => {
      void import('./lib/monaco');
      void import('./lib/scene');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  // ---- Files ----

  function openEntry(entry: Entry, inTab = false) {
    if (!root) return;
    const visitPlace = inTab ? openTab : go;
    if (isList(entry)) {
      visitPlace({ kind: 'list', path: entry.path });
    } else {
      // From a search, Up leads back to its results; from elsewhere, to the folder or archive the file is in.
      const here = !inTab && list && entries.includes(entry) ? list : null;
      const from = here ?? { kind: 'list' as const, path: holderOf(entry.path) };
      pickIn(listKeyOf(from) ?? '', onlyPick(entry.path), inTab ? nextTab.current : active);
      visitPlace({ kind: 'viewer', entry, from });
    }
    setRecent(addRecent(root, entry));
  }

  /** Opens something known only by its name and place: its full details come with the list it is in. */
  async function openKnown(known: Entry | Favourite) {
    if ('size' in known) {
      openEntry(known);
      return;
    }
    if (known.kind === 'folder' || known.kind === 'archive') {
      openEntry(asEntry(known));
      return;
    }
    const holder = holderOf(known.path);
    const ready = states[holder];
    const from = ready?.state === 'ready' ? ready.listing : null;
    const entry = from?.entries.find((one) => one.path === known.path);
    if (entry) openEntry(entry);
    else go({ kind: 'list', path: holder }, known.path);
  }

  function pickFromTree(entry: Entry) {
    const path = holderOf(entry.path);
    go({ kind: 'list', path }, entry.path);
  }

  async function runSearch(query: string) {
    const text = query.trim();
    if (!root || !text) return;
    try {
      go({ kind: 'search', query: text, ...(await searchIndex(root, text)) });
    } catch (error) {
      toastProblem(error);
    }
  }

  function toggleOpen(entry: Entry) {
    setOpened((previous) => {
      const next = new Set(previous);
      if (!next.delete(entry.path)) next.add(entry.path);
      return next;
    });
    if (!opened.has(entry.path)) need(entry.path);
  }

  const isFavourite = (entry: Entry) => favourites.some((one) => one.path === entry.path);
  const favour = (entry: Favourite) => {
    if (root) setFavourites(toggleFavourite(root, entry));
  };

  // ---- Changing files ----

  function setEditMode(on: boolean) {
    if (on) setOver({ kind: 'turnOn' });
    else settled(() => setEditing(false));
  }

  async function save(): Promise<boolean> {
    try {
      const { written } = await saveChanges();
      const count = written.length;
      if (count > 0 && root) {
        toast(`Saved ${count === 1 ? splitPath(written[0] ?? '').name : `${count} files`} to mods`, {
          path: count === 1 ? written[0] : `${root}${root.includes('\\') ? '\\' : '/'}mods`,
        });
      }
      return true;
    } catch (error) {
      toastProblem(error);
      return false;
    }
  }

  async function replace(entry: Entry) {
    if (!root) return;
    try {
      const fileName = await modFileName(root, entry);
      const source = await open({ title: `Pick the file to put in place of ${fileName}` });
      if (typeof source === 'string') changeFile(entry, fileName, source);
    } catch (error) {
      toastProblem(error);
    }
  }

  const unsaved = useRef(edits.changes.size);
  unsaved.current = edits.changes.size;
  useEffect(
    () =>
      onClose(() => {
        if (unsaved.current === 0) return true;
        setOver({ kind: 'unsaved', then: destroyWindow });
        return false;
      }),
    [],
  );

  // ---- What can be done with a file ----

  const current = listKey ? (picks[`${active}:${listKey}`] ?? noPicks) : noPicks;
  const picked = useMemo(
    () => (current.picked.size > 1 ? entries.filter((entry) => current.picked.has(entry.path)) : []),
    [entries, current],
  );
  const selected =
    place.kind === 'viewer' ? place.entry : (entries.find((entry) => entry.path === current.current) ?? null);

  function menuOf(entry: Entry): MenuItem[] {
    const many = picked.length > 1 && current.picked.has(entry.path) ? picked : [entry];
    const isOpen = place.kind === 'viewer' && place.entry.path === entry.path;
    return entryMenu(entry, {
      open: isOpen ? null : () => openEntry(entry),
      openInTab: () => openEntry(entry, true),
      favourite: { on: isFavourite(entry), toggle: () => favour(entry) },
      exportIt: entry.kind === 'resource' ? () => setOver({ kind: 'export', entries: many }) : null,
      replace: editing && !isList(entry) ? () => void replace(entry) : null,
      label: () => setOver({ kind: 'label', entry }),
      search: (query) => void runSearch(query),
    });
  }
  const openMenu = (entry: Entry, x: number, y: number) => setMenu({ x, y, items: menuOf(entry) });

  function exportPicked() {
    const of = picked.length > 1 ? picked : [selected].filter((entry) => entry !== null);
    const resources = of.filter((entry) => entry.kind === 'resource');
    if (resources.length > 0) setOver({ kind: 'export', entries: resources });
  }

  const gameMenu: MenuItem[] = [
    { label: 'Open another game folder…', icon: FolderOpen, run: chooseGame },
    ...knownGames()
      .filter((path) => path !== root)
      .slice(0, 4)
      .map((path) => ({
        label: splitPath(path).name,
        hint: splitPath(path).folder,
        run: () => settled(() => void openGame(path)),
      })),
    { separator: 'games' },
    {
      label:
        index.status?.resources && index.status.archives >= index.status.total
          ? 'Read what changed since last time'
          : 'Read the whole game',
      icon: Database,
      disabled: index.running,
      run: index.run,
    },
    { label: `Show in ${fileManager}`, icon: FolderSearch, run: () => root && void reveal(root) },
  ];

  // ---- Filters ----

  const filterKey = listKey ? `${active}:${listKey}` : section;
  const filter = filters[filterKey] ?? '';
  const setFilter = (text: string, key = filterKey) => setFilters((previous) => ({ ...previous, [key]: text }));

  // ---- Sections ----

  const openSection = (next: Section) => {
    if (next === 'home') go(HOME);
    else if (next === 'explorer') go({ kind: 'list', path: root ?? '' });
    else go(sectionRoot(next));
  };
  function showInterior(interior: Interior) {
    setMapFocus({ x: interior.position[0], y: interior.position[1] });
    setFilter('', 'map');
    go(sectionRoot('map'));
  }
  const actionsOf = (id: Section): SectionActions => ({
    filter: filters[id] ?? '',
    onFilter: (text) => setFilter(text, id),
    onItem: (target: SectionPlace) => go(target),
    onEntry: openEntry,
    onSearch: (query) => void runSearch(query),
    onShowInterior: showInterior,
    mapFocus,
  });

  // ---- The path, and up ----

  const parent = list?.kind === 'list' && list.path !== root ? holderOf(list.path) : null;
  const up = upFrom(place, parent);
  const goUp = () => {
    if (!up) return;
    const from = place.kind === 'list' ? place.path : null;
    go(up, from);
  };

  const steps: PathStep[] = [];
  const step = (target: Place, label: string, title: string) =>
    steps.push({ key: `${steps.length}:${title}`, name: label, title, onSelect: () => go(target) });
  if (root) {
    if (place.kind === 'home') step(HOME, 'Home', 'Home');
    else if (place.kind === 'section') {
      step(HOME, 'Library', 'The pages of the library');
      step(sectionRoot(place.section), sectionInfo(place.section).label, sectionInfo(place.section).hint);
      const item = itemName(place);
      if (item !== null) step(place, item, item);
    } else if (list?.kind === 'search') {
      step({ kind: 'list', path: root }, name, root);
      step(list, `Search for “${list.query}”`, 'Search results');
    } else if (list) {
      step({ kind: 'list', path: root }, name, root);
      for (const path of list.path === root ? [] : [...foldersTo(root, list.path), list.path]) {
        step({ kind: 'list', path }, splitPath(path).name, path);
      }
    }
    if (place.kind === 'viewer') step(place, place.entry.name, place.entry.path);
    // Where one already is leads nowhere.
    const last = steps.at(-1);
    if (last) last.onSelect = null;
  }

  const titleOf = (target: Place): string => {
    if (target.kind === 'home') return 'Home';
    if (target.kind === 'viewer') return target.entry.name;
    if (target.kind === 'search') return `“${target.query}”`;
    if (target.kind === 'section') return itemName(target) ?? sectionInfo(target.section).label;
    return target.path === root ? name : splitPath(target.path).name;
  };

  // ---- Keys of the whole window; the handler changes at every render, the listener does not ----

  const onKey = useRef<(event: globalThis.KeyboardEvent) => void>(() => undefined);
  onKey.current = (event) => {
    const command = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const run = (action: () => void) => {
      event.preventDefault();
      action();
    };
    if (over || menu) return;
    if (event.key === 'F1') return run(() => setOver({ kind: 'help' }));
    if (command && key === 'o') return run(chooseGame);
    if (!root) return;
    const inEditor = event.target instanceof HTMLElement && event.target.closest('.monaco-editor') !== null;
    const toFilter = () => {
      const boxes = [...document.querySelectorAll<HTMLInputElement>('input[data-filter]')];
      boxes.find((box) => box.checkVisibility())?.select();
    };
    if (event.ctrlKey && event.key === 'Tab') {
      const at = tabs.findIndex((one) => one.id === active);
      const next = tabs[(at + (event.shiftKey ? -1 : 1) + tabs.length) % tabs.length];
      if (next) run(() => setActive(next.id));
    } else if (command && key === 'k') run(() => setOver({ kind: 'search', query: '' }));
    else if (command && key === 't') run(() => openTab(HOME));
    else if (command && key === 'w') run(() => closeTab(active));
    else if (command && key === 's') run(() => void save());
    else if (command && key === 'e') run(exportPicked);
    else if (command && key === 'f' && !inEditor) run(toFilter);
    else if (command && /^[1-9]$/.test(key)) {
      const target = key === '9' ? tabs.at(-1) : tabs[Number(key) - 1];
      if (target) run(() => setActive(target.id));
    } else if (event.altKey && event.key === 'ArrowLeft' && !inEditor) run(() => travel(-1));
    else if (event.altKey && event.key === 'ArrowRight' && !inEditor) run(() => travel(1));
    else if (event.altKey && event.key === 'ArrowUp' && !inEditor) run(goUp);
    else if (event.key === 'F5') {
      run(() => {
        if (list?.kind === 'list') void read(list.path);
        refreshMods(root).catch(toastProblem);
      });
    } else if (typing(event.target)) return;
    else if (event.key === '/') run(toFilter);
    else if (event.key === 'Escape') {
      if (place.kind === 'viewer' || (place.kind === 'section' && place.item)) run(goUp);
      else if (filter) run(() => setFilter(''));
    }
  };
  const travelRef = useRef(travel);
  travelRef.current = travel;
  useEffect(() => {
    const listener = (event: globalThis.KeyboardEvent) => onKey.current(event);
    // The mouse's Back and Forward buttons.
    const buttons = (event: MouseEvent) => {
      if (event.button === 3) travelRef.current(-1);
      else if (event.button === 4) travelRef.current(1);
    };
    window.addEventListener('keydown', listener);
    window.addEventListener('mouseup', buttons);
    return () => {
      window.removeEventListener('keydown', listener);
      window.removeEventListener('mouseup', buttons);
    };
  }, []);

  useEffect(() => setStats(null), [place]);
  useEffect(() => {
    document.title = root ? `${titleOf(place)}, Plonk Explorer` : 'Plonk Explorer';
  }, [place, root]);

  // ---- What is on show ----

  const count = (value: number, one: string) => `${value.toLocaleString('en-US')} ${value === 1 ? one : `${one}s`}`;
  let status = '';
  if (place.kind === 'viewer') {
    status = `${place.entry.name}, ${formatSize(place.entry.size)}`;
  } else if (list && (list.kind === 'search' || listing)) {
    status =
      shown === entries.length
        ? count(shown, 'item')
        : `${shown.toLocaleString('en-US')} of ${count(entries.length, 'item')}`;
    if (picked.length > 1) {
      status += `, ${picked.length.toLocaleString('en-US')} picked (${formatSize(picked.reduce((sum, entry) => sum + entry.size, 0))})`;
    }
  } else if (root && index.status) {
    status = `${index.status.resources.toLocaleString('en-US')} files can be searched`;
  }

  const inSection = place.kind === 'section' ? place : null;
  const childrenOf = useCallback(
    (path: string) => {
      const known = states[path];
      return known?.state === 'ready' ? known.listing.entries : null;
    },
    [states],
  );
  const top = root ? (childrenOf(root) ?? []) : [];

  let page = null;
  if (root && place.kind === 'home') {
    page = (
      <HomePage
        root={root}
        name={name}
        status={index.status}
        indexing={index.running}
        recent={recent}
        onSearch={() => setOver({ kind: 'search', query: '' })}
        onSection={openSection}
        onOpen={(item) => void openKnown(item)}
        onIndex={index.run}
      />
    );
  } else if (root && place.kind === 'viewer') {
    page = <DocumentView key={place.entry.path} root={root} entry={place.entry} editing={editing} onStats={setStats} />;
  } else if (root && list?.kind === 'list' && !listing) {
    const title = splitPath(list.path).name;
    if (state?.state === 'failed') {
      page = <ErrorPanel title={`${title} did not open`} error={state.error} onRetry={() => void read(list.path)} />;
    } else if (isArchivePath(list.path)) {
      const progress = state?.state === 'loading' ? state.progress : null;
      const leave = () => (history.index > 0 ? travel(-1) : go({ kind: 'list', path: holderOf(list.path) }));
      page = <ScanPanel name={title} progress={progress} onLeave={leave} />;
    } else page = <ListSkeleton />;
  } else if (root && list) {
    const isSearch = list.kind === 'search';
    const folder = isSearch ? null : list.path;
    const asFolder: Entry | null = folder
      ? {
          name: splitPath(folder).name,
          path: folder,
          kind: isArchivePath(folder) ? 'archive' : 'folder',
          size: 0,
          items: null,
        }
      : null;
    let note = asFolder ? describe(asFolder) : '';
    if (folder === root) note = 'Everything the game is installed with';
    if (isSearch) {
      note = list.truncated
        ? `The first ${list.entries.length.toLocaleString('en-US')} files. Type more to narrow it down`
        : 'Files from every archive read so far';
    }
    let empty = 'This folder is empty.';
    if (isSearch) {
      empty = index.status?.resources
        ? 'No file has that in its name.'
        : 'Nothing can be searched yet. Read the whole game from the button at the top left.';
    } else if (asFolder?.kind === 'archive') empty = 'Nothing was found in this archive.';
    page = (
      <FilesPage
        root={root}
        title={isSearch ? `“${list.query}”` : titleOf(list)}
        note={note}
        listKey={`${active}:${listKey}`}
        entries={entries}
        look={look}
        filter={filter}
        onFilter={setFilter}
        picks={current}
        onPicks={(next) => listKey && pickIn(listKey, next)}
        onOpen={openEntry}
        onMenu={openMenu}
        onUp={goUp}
        onShown={setShown}
        empty={empty}
      />
    );
  }

  return (
    <div className="pk app-window">
      <TitleBar
        tabs={
          root
            ? tabs.map(({ id, history: { stack, index: at } }) => {
                const target = stack[at] ?? HOME;
                return {
                  id,
                  title: titleOf(target),
                  edited: target.kind === 'viewer' && edits.changes.has(target.entry.path),
                };
              })
            : []
        }
        active={active}
        onSelect={setActive}
        onClose={closeTab}
        onNew={root ? () => openTab(HOME) : null}
        onHelp={() => setOver({ kind: 'help' })}
      />
      {root ? (
        <div className="flex min-h-0 flex-1">
          <Sidebar
            name={name}
            path={root}
            games={gameMenu}
            page={sidebar}
            onPage={setSidebar}
            section={section}
            onHome={() => go(HOME)}
            onSection={openSection}
            favourites={favourites}
            selected={selected?.path ?? null}
            onFavourite={(item) => void openKnown(item)}
            onFavouriteMenu={(item, x, y) =>
              setMenu({
                x,
                y,
                items: [
                  { label: 'Open', run: () => void openKnown(item) },
                  { label: 'Remove from favourites', run: () => favour(item) },
                ],
              })
            }
          >
            <FolderTree
              top={top}
              childrenOf={childrenOf}
              open={opened}
              current={list?.kind === 'list' ? list.path : null}
              selected={list?.kind === 'list' ? (selected?.path ?? null) : null}
              onToggle={toggleOpen}
              onNavigate={(entry) => go({ kind: 'list', path: entry.path })}
              onPick={pickFromTree}
              onActivate={openEntry}
              onMenu={openMenu}
            />
          </Sidebar>
          <div className="pk-sheet flex min-w-0 flex-1 flex-col overflow-hidden">
            <Toolbar
              steps={steps}
              canBack={history.index > 0}
              canForward={history.index < history.stack.length - 1}
              canUp={up !== null}
              onBack={() => travel(-1)}
              onForward={() => travel(1)}
              onUp={goUp}
              onSearch={() => setOver({ kind: 'search', query: '' })}
              look={list && place.kind !== 'viewer' ? look : null}
              onLook={(next) => {
                setLook(next);
                localStorage.setItem(lookKey, next);
              }}
              onHash={() => setOver({ kind: 'hash' })}
              editing={editing}
              onEditing={setEditMode}
            />
            <div className="relative flex min-h-0 flex-1">
              {page && <Guard of={`${active}:${JSON.stringify(place)}`}>{page}</Guard>}
              {sections.map(({ id }) =>
                visited.has(id) && id !== 'home' && id !== 'explorer' ? (
                  <Activity
                    key={`${root}:${id}`}
                    mode={inSection?.section === id && !inSection.item ? 'visible' : 'hidden'}
                  >
                    <Guard of={id}>
                      <SectionPage root={root} section={id} actions={actionsOf(id)} />
                    </Guard>
                  </Activity>
                ) : null,
              )}
              {inSection?.item && (
                <Guard of={JSON.stringify(inSection)}>
                  <SectionItem root={root} place={inSection} onBack={goUp} actions={actionsOf(inSection.section)} />
                </Guard>
              )}
              {list && picked.length > 1 && place.kind !== 'viewer' && (
                <ManyPane entries={picked} onExport={exportPicked} />
              )}
              {list &&
                selected &&
                (picked.length < 2 || place.kind === 'viewer') &&
                (listing || list.kind === 'search' || place.kind === 'viewer') && (
                  <Guard of={selected.path}>
                    <EntryPane
                      root={root}
                      entry={selected}
                      full={place.kind === 'viewer'}
                      stats={stats}
                      onOpen={() => (place.kind === 'viewer' ? goUp() : openEntry(selected))}
                      onExport={() => setOver({ kind: 'export', entries: [selected] })}
                      favourite={{ on: isFavourite(selected), toggle: () => favour(selected) }}
                      menu={menuOf(selected)}
                      onLabel={() => setOver({ kind: 'label', entry: selected })}
                    />
                  </Guard>
                )}
            </div>
          </div>
        </div>
      ) : (
        <Welcome error={problem} games={knownGames()} onChoose={chooseGame} onOpen={(path) => void openGame(path)} />
      )}
      {root && (
        <StatusBar
          shown={status}
          work={index.work}
          editing={editing}
          changes={edits.changes}
          onSave={() => void save()}
        />
      )}
      <Toasts />
      {menu && <ContextMenu menu={menu} onClose={closeMenu} />}
      {over?.kind === 'help' && <HelpDialog onClose={close} />}
      {over?.kind === 'hash' && root && <HashDialog root={root} onClose={close} />}
      {over?.kind === 'export' && root && <ExportDialog root={root} entries={over.entries} onClose={close} />}
      {over?.kind === 'label' && root && (
        <LabelDialog kind="files" labelKey={fileKey(root, over.entry)} name={over.entry.name} onClose={close} />
      )}
      {over?.kind === 'search' && root && (
        <SearchPalette
          root={root}
          status={index.status}
          indexing={index.running}
          recent={recent}
          initial={over.query}
          onClose={close}
          onOpen={(entry) => void openKnown(entry)}
          onSection={openSection}
          onAll={(query) => void runSearch(query)}
          onText={(query) => {
            setFilter(query, 'text');
            go(sectionRoot('text'));
          }}
          onIndex={index.run}
        />
      )}
      {over?.kind === 'turnOn' && (
        <TurnOnEditing
          onClose={close}
          onYes={() => {
            setEditing(true);
            close();
          }}
        />
      )}
      {over?.kind === 'unsaved' && (
        <UnsavedChanges
          count={edits.changes.size}
          onClose={close}
          onDiscard={() => {
            for (const path of edits.changes.keys()) undoChange(path);
            close();
            over.then();
          }}
          onSave={() => {
            close();
            void save().then((saved) => saved && over.then());
          }}
        />
      )}
    </div>
  );
}
