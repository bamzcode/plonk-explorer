import { Hash, Tag, Tags, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { addSharedLabels, shareLabels } from '../lib/labelFiles';
import { cleanTag, type Label, type LabelKind, parseTags, setLabel, tagCounts } from '../lib/labels';
import { toast, toastProblem, toastSaved } from '../lib/toast';
import { Popover } from './Popover';
import { Button, Dialog, GroupTitle } from './ui';
import { useLabels } from './useLabels';

/** A tag, as a small chip; with `onRemove`, a button takes it away. */
export function TagChip({ tag, onRemove, onClick }: { tag: string; onRemove?: () => void; onClick?: () => void }) {
  const chip = 'inline-flex h-6 max-w-full shrink-0 items-center gap-1 rounded-tick bg-field px-2 text-small';
  if (onRemove) {
    return (
      <span className={chip}>
        <span className="truncate">{tag}</span>
        <button
          type="button"
          aria-label={`Remove ${tag}`}
          title="Remove"
          onClick={onRemove}
          className="-mr-1 grid size-4 place-items-center rounded-tick text-muted hover:bg-hover hover:text-text"
        >
          <X size={12} aria-hidden />
        </button>
      </span>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${chip} text-muted hover:bg-hover hover:text-text`}>
        <span className="truncate">{tag}</span>
      </button>
    );
  }
  return <span className={`${chip} text-muted`}>{tag}</span>;
}

/** A row's tags in a list: the first two, and how many more. */
export function TagRun({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null;
  return (
    // The name comes first: in a narrow column the tags give way before it does.
    // A chip that does not fit wraps out of sight, whole, rather than showing a sliver.
    <span
      className="flex h-5 min-w-0 shrink-[100] flex-wrap items-center gap-1 overflow-hidden"
      title={tags.join(', ')}
    >
      {tags.slice(0, 2).map((tag) => (
        <span key={tag} className="inline-flex h-5 items-center rounded-tick bg-field px-1.5 text-status text-muted">
          {tag}
        </span>
      ))}
      {tags.length > 2 && <span className="text-status text-muted">+{tags.length - 2}</span>}
    </span>
  );
}

/** Gives a file or a sound a nickname and tags. */
export function LabelDialog({
  kind,
  labelKey,
  name,
  onClose,
}: {
  kind: LabelKind;
  labelKey: string;
  /** Its own name. */
  name: string;
  onClose: () => void;
}) {
  const all = useLabels();
  const own = all[kind][labelKey];
  const [nickname, setNickname] = useState(own?.nickname ?? '');
  const [tags, setTags] = useState<string[]>(own?.tags ?? []);
  const [typing, setTyping] = useState('');

  const typed = cleanTag(typing);
  const used = useMemo(() => tagCounts(all).map(([tag]) => tag), [all]);
  const offered = used.filter((tag) => !tags.includes(tag) && (!typed || tag.includes(typed))).slice(0, 8);

  function add(text: string) {
    const more = parseTags(text).filter((tag) => !tags.includes(tag));
    if (more.length > 0) setTags([...tags, ...more]);
    setTyping('');
  }

  function done() {
    setLabel(kind, labelKey, { nickname, tags: typed ? [...tags, ...parseTags(typing)] : tags });
    onClose();
  }

  return (
    <Dialog label="Nickname and tags" onClose={onClose} className="w-[460px]">
      <form
        className="p-[26px]"
        onSubmit={(event) => {
          event.preventDefault();
          done();
        }}
      >
        <h2 className="text-dialog font-semibold">Nickname and tags</h2>
        <p className="mt-1 truncate text-muted select-text" title={name}>
          {name}
        </p>

        <label className="mt-6 block">
          <GroupTitle>Nickname</GroupTitle>
          <span className="pk-field mt-1.5 w-full">
            <input
              value={nickname}
              autoFocus
              maxLength={80}
              spellCheck={false}
              placeholder="A name you will know it by"
              onChange={(event) => setNickname(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                event.preventDefault();
                done();
              }}
            />
          </span>
        </label>

        <div className="mt-5">
          <GroupTitle>Tags</GroupTitle>
          {tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <TagChip key={tag} tag={tag} onRemove={() => setTags(tags.filter((other) => other !== tag))} />
              ))}
            </div>
          )}
          <span className="pk-field mt-2 w-full">
            <Hash size={15} aria-hidden />
            <input
              value={typing}
              aria-label="Add a tag"
              spellCheck={false}
              placeholder="Add a tag, then press Enter"
              onChange={(event) => {
                const text = event.target.value;
                if (text.includes(',')) add(text);
                else setTyping(text);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && typed) {
                  event.preventDefault();
                  add(typing);
                }
                if (event.key === 'Backspace' && !typing && tags.length > 0) setTags(tags.slice(0, -1));
              }}
            />
          </span>
          {offered.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-status text-muted">Used before</span>
              {offered.map((tag) => (
                <TagChip key={tag} tag={tag} onClick={() => add(tag)} />
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pt-7">
          {own && (
            <Button
              className="dialog text-danger"
              onClick={() => {
                setLabel(kind, labelKey, { tags: [] });
                onClose();
              }}
            >
              Clear
            </Button>
          )}
          <Button className="dialog ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button look="main" className="dialog" onClick={done}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** The tags in use, each filtering the list it is on, and the way to share them or add someone else's. */
export function TagsMenu({ onFilter }: { onFilter: (text: string) => void }) {
  const all = useLabels();
  const counts = tagCounts(all);
  return (
    <Popover icon={Tags} label="Tags" className="w-[320px]">
      <GroupTitle>Your tags</GroupTitle>
      {counts.length === 0 ? (
        <p className="mt-1.5 text-small text-muted">
          Nothing is tagged yet. Right-click a file, or use the tag button on a sound, to give it a nickname and tags.
        </p>
      ) : (
        <div className="mt-2 flex max-h-[180px] scroll-y flex-wrap gap-1.5">
          {counts.slice(0, 40).map(([tag, count]) => (
            <button
              key={tag}
              type="button"
              title={`Show what is tagged ${tag}`}
              onClick={() => onFilter(`#${tag}`)}
              className="inline-flex h-6 items-center gap-1.5 rounded-tick bg-field px-2 text-small hover:bg-hover"
            >
              {tag}
              <span className="text-status text-muted">{count}</span>
            </button>
          ))}
        </div>
      )}
      <p className="mt-3 text-status text-muted">Type # and a tag in the filter to find what has it.</p>
      <div className="mt-3.5 flex gap-2 border-t border-line pt-3.5">
        <Button
          className="flex-1"
          onClick={() => {
            shareLabels()
              .then((path) => path && toastSaved(path))
              .catch(toastProblem);
          }}
        >
          Share yours…
        </Button>
        <Button
          className="flex-1"
          onClick={() => {
            addSharedLabels()
              .then((changed) => {
                if (changed === null) return;
                toast(changed === 0 ? 'Nothing new in that file' : `Added nicknames and tags for ${changed}`);
              })
              .catch(toastProblem);
          }}
        >
          Add shared…
        </Button>
      </div>
    </Popover>
  );
}

/** A file's or a sound's tags in its details, and the way to change them. */
export function LabelLine({ label, name, onEdit }: { label: Label | undefined; name: string; onEdit: () => void }) {
  if (!label) {
    return (
      <button
        type="button"
        onClick={onEdit}
        className="-ml-1 inline-flex h-7 items-center gap-1.5 rounded-tick px-1 text-small text-muted hover:bg-hover hover:text-text"
      >
        <Tag size={14} aria-hidden />
        Add a nickname or tags
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {label.nickname && (
        <p className="text-small text-muted">
          Its own name: <span className="text-text select-text">{name}</span>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        {label.tags.map((tag) => (
          <TagChip key={tag} tag={tag} />
        ))}
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex h-6 items-center rounded-tick px-1.5 text-small text-muted hover:bg-hover hover:text-text"
        >
          {label.tags.length > 0 ? 'Edit' : 'Add tags'}
        </button>
      </div>
    </div>
  );
}
