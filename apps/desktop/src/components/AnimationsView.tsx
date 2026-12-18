import { Film, PersonStanding } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { type ClipDictionary, animationClips, animationDictionaries } from '../lib/animations';
import { type Character, characterList, characterPreview } from '../lib/characters';
import { ModelView } from './ModelView';
import { PickList } from './PickList';
import { useSettled } from './preview';
import { SectionGate } from './SectionGate';
import { SkeletonLines } from './skeleton';
import { Stage } from './Stage';
import { PageHead, Select, Switch } from './ui';
import { useBuilt } from './useBuilt';
import { useSection } from './useSection';

/** The character a set's moves most likely fit, from its name (female, male, an animal), else the first one. */
function guessCharacter(dictionary: string, characters: Character[]): string | null {
  const name = dictionary.toLowerCase();
  // Animals are named <prefix>_<species>_... (`crb_deer_whitetailed_m_00`).
  const animal = characters.find((c) => {
    const species = c.name.split('_')[1];
    return c.kind === 'animal' && species !== undefined && name.includes(species);
  });
  if (animal) return animal.name;
  const humans = characters.filter((c) => c.kind === 'character');
  const end = name.includes('female') ? '_00' : '_01';
  const story = humans.find((c) => c.name.startsWith('player_story') && c.name.endsWith(end));
  return story?.name ?? humans[0]?.name ?? characters[0]?.name ?? null;
}

/** Where something will be shown, before anything is picked. */
export function StageHint({ icon: Icon, children }: { icon: typeof Film; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 p-3.5">
      <Stage className="grid flex-1 place-items-center">
        <span className="flex max-w-[300px] flex-col items-center gap-3 text-center text-muted">
          <Icon size={40} strokeWidth={1.3} aria-hidden />
          {children}
        </span>
      </Stage>
    </div>
  );
}

type Props = { root: string; filter: string; onFilter: (text: string) => void };

/** The moves of the game by set, and the one picked played on a character. */
export function AnimationsView(props: Props) {
  const section = useSection(props.root, () => animationDictionaries(props.root));
  return (
    <SectionGate
      section={section}
      icon={Film}
      title="Finding the animations"
      note="The first time, anim.rpf is read from end to end, which takes about a minute. After that this page opens at once."
      failed="The animations could not be read"
    >
      {(all) => <Animations {...props} all={all} />}
    </SectionGate>
  );
}

function Animations({ root, filter, onFilter, all }: Props & { all: ClipDictionary[] }) {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [dictionary, setDictionary] = useState<string | null>(null);
  const [clip, setClip] = useState<string | null>(null);
  /** Who was asked to play it; null: whoever fits. */
  const [asked, setAsked] = useState<string | null>(null);
  const [bones, setBones] = useState(false);

  useEffect(() => {
    let current = true;
    // Without packs.rpf there is nobody to play them, but the moves still list. The unnamed would only lengthen it.
    characterList(root).then(
      (value) => current && setCharacters(value.filter((c) => !c.name.startsWith('ped_0x'))),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [root]);

  const character = useMemo(
    () => asked ?? (dictionary ? guessCharacter(dictionary, characters) : null),
    [asked, dictionary, characters],
  );
  const clips = useSettled(dictionary ?? '', dictionary ? () => animationClips(root, dictionary) : null, 120);
  const list = clips.state === 'ready' ? clips.value : [];
  useEffect(() => setClip(clips.state === 'ready' ? (clips.value[0]?.name ?? null) : null), [clips]);

  // The character is put together once; each move comes on its own and is played on it.
  const body = useBuilt(character, character ?? '', () => characterPreview(root, character ?? '', null));
  const move = useBuilt(
    character && dictionary && clip ? `${character}:${dictionary}:${clip}` : null,
    character ?? '',
    () =>
      characterPreview(root, character ?? '', null, {
        dictionary: dictionary ?? '',
        clip: clip ?? '',
        skeletonOnly: true,
      }),
    120,
  );

  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return needle ? all.filter((item) => item.name.toLowerCase().includes(needle)) : all;
  }, [all, filter]);

  const path = bones ? move.value : body.value;
  let busy: string | null = null;
  if (!bones && body.busy) busy = 'Getting the character ready…';
  else if (move.busy && clip) busy = 'Reading the move…';
  const problem = (bones ? null : body.error) ?? move.error;

  return (
    <main aria-label="Animations" className="flex min-w-0 flex-1 flex-col">
      <PageHead
        title="Animations"
        note={`${all.length.toLocaleString('en-US')} sets of moves`}
        filter={filter}
        onFilter={onFilter}
      >
        <Switch label="Bones only" on={bones} onChange={setBones} />
        <Select
          label="Played by"
          value={character ?? ''}
          disabled={characters.length === 0}
          onChange={setAsked}
          options={
            characters.length === 0
              ? [{ id: '', label: 'Nobody to play it' }]
              : characters.map((item) => ({ id: item.name, label: item.display ?? item.name }))
          }
          className="max-w-[200px]"
        />
      </PageHead>
      <div className="flex min-h-0 flex-1 border-t border-line">
        <PickList
          label="Sets of moves"
          rows={rows}
          rowKey={(item) => item.name}
          selected={dictionary}
          onPick={(item) => setDictionary(item.name)}
          hint={(item) => item.name}
          empty="Nothing here matches that."
          className="w-[290px] border-r border-line"
        >
          {(item) => <span className="truncate">{item.name.replaceAll('@', ' › ')}</span>}
        </PickList>
        {dictionary && clips.state !== 'ready' && clips.state !== 'failed' && (
          <SkeletonLines count={8} className="w-[210px] shrink-0 border-r border-line p-5" />
        )}
        {clips.state === 'failed' && (
          <p className="w-[210px] shrink-0 border-r border-line p-4 text-danger select-text">{clips.error}</p>
        )}
        {clips.state === 'ready' && (
          <PickList
            label="Moves"
            rows={list}
            rowKey={(item) => item.name}
            selected={clip}
            onPick={(item) => setClip(item.name)}
            hint={(item) => item.name}
            empty="This set is empty."
            className="w-[210px] border-r border-line"
          >
            {(item) => (
              <>
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <span className="text-small text-muted">{item.duration.toFixed(1)} s</span>
              </>
            )}
          </PickList>
        )}
        {dictionary && character ? (
          <ModelView
            path={path}
            title={clip ?? dictionary}
            person={!bones}
            animation={bones ? null : move.value}
            busy={busy}
            banner={path ? problem : null}
            error={path ? null : problem}
          />
        ) : (
          <StageHint icon={PersonStanding}>
            {dictionary ? 'There is nobody to play it: packs.rpf is missing.' : 'Pick a set of moves to see it played.'}
          </StageHint>
        )}
      </div>
    </main>
  );
}
