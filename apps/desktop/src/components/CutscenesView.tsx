import { Clapperboard, Play } from 'lucide-react';
import { useMemo, useState } from 'react';

import { type Cutscene, cutsceneList, cutscenePreview, type SceneMember } from '../lib/cutscenes';
import { StageHint } from './AnimationsView';
import { Name } from './copy';
import { ModelView } from './ModelView';
import { PickList } from './PickList';
import { PreviewSection, Properties } from './preview';
import { SectionGate } from './SectionGate';
import { PageHead } from './ui';
import { useBuilt } from './useBuilt';
import { useSection } from './useSection';

type Props = { root: string; filter: string; onFilter: (text: string) => void };

const plays = (member: SceneMember) => member.kind === 'character' && member.clips.length > 0;

/** The scenes of the story, who is in them, and any of the cast playing its part. */
export function CutscenesView(props: Props) {
  const section = useSection(props.root, () => cutsceneList(props.root));
  return (
    <SectionGate
      section={section}
      icon={Clapperboard}
      title="Finding the cutscenes"
      note="The first time, every scene of the story is read, which takes a few minutes. After that this page opens at once."
      failed="The cutscenes could not be read"
    >
      {(all) => <Cutscenes {...props} all={all} />}
    </SectionGate>
  );
}

function Cutscenes({ root, filter, onFilter, all }: Props & { all: Cutscene[] }) {
  const [scene, setScene] = useState<Cutscene | null>(null);
  const [actor, setActor] = useState<SceneMember | null>(null);
  const key = scene && actor ? `${scene.name}:${actor.handle}` : null;
  const built = useBuilt(key, scene?.name ?? '', () => cutscenePreview(root, scene?.name ?? '', actor?.handle ?? ''));
  const rows = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return all;
    return all.filter(
      (item) =>
        item.name.toLowerCase().includes(needle) ||
        item.cast.some((member) => `${member.handle} ${member.model ?? ''}`.toLowerCase().includes(needle)),
    );
  }, [all, filter]);

  return (
    <main aria-label="Cutscenes" className="flex min-w-0 flex-1 flex-col">
      <PageHead
        title="Cutscenes"
        note={`${all.length.toLocaleString('en-US')} scenes, with their cast and cameras`}
        filter={filter}
        onFilter={onFilter}
        placeholder="Filter by name or cast"
      />
      <div className="flex min-h-0 flex-1 border-t border-line">
        <PickList
          label="Scenes"
          rows={rows}
          rowKey={(item) => item.name}
          selected={scene?.name ?? null}
          onPick={(item) => {
            setScene(item);
            // Someone starts playing at once; another can take over.
            setActor(item.cast.find(plays) ?? null);
          }}
          hint={(item) => item.name}
          empty="Nothing here matches that."
          className="w-[290px] border-r border-line"
        >
          {(item) => (
            <>
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              <span className="text-small text-muted" title="People in it">
                {item.cast.length}
              </span>
            </>
          )}
        </PickList>
        {scene && actor ? (
          <ModelView
            path={built.value}
            title={`${actor.handle}, ${scene.name}`}
            person
            busy={built.busy ? `Getting ${actor.handle} ready…` : null}
            banner={built.value ? built.error : null}
            error={built.value ? null : built.error}
          />
        ) : (
          <StageHint icon={Clapperboard}>
            {scene ? 'Nobody in this scene can be shown yet.' : 'Pick a scene to see it played.'}
          </StageHint>
        )}
        {scene && (
          <aside aria-label="Scene" className="w-[300px] shrink-0 scroll-y border-l border-line p-3.5">
            <h2 className="text-title font-semibold break-words select-text">
              <Name>{scene.name}</Name>
            </h2>
            <p className="mt-0.5 pb-3.5 text-muted">
              {scene.variantOf ? `Another version of ${scene.variantOf}` : 'Scene of the story'}
            </p>
            <Properties
              rows={[
                ['Camera cuts', scene.sections],
                ['Cameras', scene.cameras],
                ['Missing moves', scene.missing || null],
              ]}
            />
            {scene.missing > 0 && (
              <p className="pt-3 text-small text-muted">
                Parts of it will stand still: some moves are not in this copy.
              </p>
            )}
            {scene.cast.length > 0 && (
              <PreviewSection title="Cast">
                {scene.cast.map((member) => (
                  <button
                    key={member.handle}
                    type="button"
                    disabled={!plays(member)}
                    aria-pressed={actor?.handle === member.handle}
                    title={plays(member) ? 'See their part' : 'Cannot be shown yet'}
                    onClick={() => setActor(member)}
                    className={`flex h-[34px] w-full items-center gap-3 rounded-row px-2.5 disabled:opacity-45 ${
                      actor?.handle === member.handle ? 'bg-selected' : 'enabled:hover:bg-hover'
                    }`}
                  >
                    <Play size={14} className="text-muted" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{member.handle}</span>
                    <span className="max-w-[50%] truncate text-small text-muted">{member.model}</span>
                  </button>
                ))}
              </PreviewSection>
            )}
            <Names title="Props" names={scene.props.map((member) => member.model ?? member.handle)} />
            <Names title="Set" names={scene.setModels} />
          </aside>
        )}
      </div>
    </main>
  );
}

function Names({ title, names }: { title: string; names: string[] }) {
  if (names.length === 0) return null;
  return (
    <PreviewSection title={title}>
      {[...new Set(names)].map((name) => (
        <p key={name} className="truncate py-1 text-muted select-text" title={name}>
          {name}
        </p>
      ))}
    </PreviewSection>
  );
}
