// The controls every view is made of, in the brand kit's shapes (packages/theme/app-ui.css).
import { Check, ChevronDown, ListFilter, type LucideIcon, Search, X } from 'lucide-react';
import { type ComponentProps, type ReactNode, type RefObject, useEffect, useRef } from 'react';

type ButtonProps = Omit<ComponentProps<'button'>, 'type'> & {
  icon?: LucideIcon;
  /** `main` is the lime one: at most one on a screen. */
  look?: 'plain' | 'field' | 'main';
  size?: 'control' | 'big' | 'small';
};

const looks = { plain: '', field: 'bg-field hover:bg-pressed', main: 'main' };
const sizes = { control: '', big: 'big', small: 'h-7 gap-1.5 px-2.5 text-small' };

export function Button({
  icon: Icon,
  look = 'plain',
  size = 'control',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button type="button" className={`pk-btn shrink-0 ${looks[look]} ${sizes[size]} ${className}`} {...rest}>
      {Icon && <Icon size={size === 'small' ? 15 : 17} aria-hidden />}
      {children}
    </button>
  );
}

/** A button that is only an icon; its label is read out, and shown when one rests on it. */
export function IconButton({
  icon: Icon,
  label,
  size = 18,
  className = '',
  ...rest
}: Omit<ComponentProps<'button'>, 'type' | 'title'> & { icon: LucideIcon; label: string; size?: number }) {
  return (
    <button type="button" title={label} aria-label={label} className={`pk-ib ${className}`} {...rest}>
      <Icon size={size} aria-hidden />
    </button>
  );
}

/** An icon that stays pressed: a view option that is on or off. */
export function ToggleIcon({
  icon,
  label,
  on,
  onClick,
  className = '',
}: {
  icon: LucideIcon;
  label: string;
  on: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <IconButton
      icon={icon}
      label={label}
      aria-pressed={on}
      onClick={onClick}
      className={`${on ? 'bg-pressed' : 'text-muted'} ${className}`}
    />
  );
}

export function Switch({
  label,
  on,
  onChange,
  title,
  disabled = false,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  title?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="pk-switch shrink-0 whitespace-nowrap disabled:opacity-35"
    >
      <i />
      {label}
    </button>
  );
}

export function CheckBox({
  label,
  on,
  onChange,
  hint,
  disabled = false,
}: {
  label: ReactNode;
  on: boolean;
  onChange: (on: boolean) => void;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label title={hint} className={`flex min-h-7 items-center gap-2.5 ${disabled ? 'opacity-45' : ''}`}>
      <input
        type="checkbox"
        checked={on}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="pk-check"
      />
      <span className="min-w-0 flex-1">{label}</span>
    </label>
  );
}

export type SegmentOption<T extends string> = { id: T; label: string; icon?: LucideIcon; hint?: string };

/** A few choices side by side, one on. With icons, the labels are read out rather than shown. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
}: {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`pk-seg shrink-0 ${className}`}>
      {options.map(({ id, label: name, icon: Icon, hint }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          aria-label={Icon ? name : undefined}
          title={hint ?? (Icon ? name : undefined)}
          onClick={() => onChange(id)}
          className={`flex-auto ${id === value ? '' : 'text-muted'}`}
        >
          {Icon ? <Icon size={16} className="pk-i" aria-hidden /> : name}
        </button>
      ))}
    </div>
  );
}

/** A choice in a list, drawn as a field; the system shows the list, so it works everywhere and for everyone. */
export function Select({
  label,
  value,
  options,
  onChange,
  disabled,
  className = '',
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <span className={`relative inline-flex h-[34px] min-w-0 items-center rounded-control bg-field ${className}`}>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-full w-full min-w-0 appearance-none truncate rounded-control bg-transparent pr-8 pl-3 hover:bg-hover disabled:opacity-35"
      >
        {options.map((option) => (
          <option key={option.id} value={option.id} className="bg-solid text-text">
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2.5 text-muted" aria-hidden />
    </span>
  );
}

/** A box to type in, with a way to clear it: a magnifier searches, a funnel narrows what is on show. */
export function SearchField({
  value,
  onChange,
  placeholder,
  label = placeholder,
  inputRef,
  filter = false,
  onEnter,
  className = 'w-52',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** The page's own filter, which Ctrl+F goes to. */
  filter?: boolean;
  onEnter?: () => void;
  className?: string;
}) {
  return (
    <div className={`pk-field shrink-0 ${className}`}>
      {filter ? <ListFilter size={16} aria-hidden /> : <Search size={16} aria-hidden />}
      <input
        ref={inputRef}
        value={value}
        aria-label={label}
        placeholder={placeholder}
        spellCheck={false}
        data-filter={filter || undefined}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && onEnter) onEnter();
          if (event.key !== 'Escape' || !value) return;
          event.stopPropagation();
          onChange('');
        }}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear"
          title="Clear"
          onClick={() => onChange('')}
          className="-mr-1.5 grid size-6 place-items-center rounded-tick hover:bg-hover"
        >
          <X size={14} aria-hidden />
        </button>
      )}
    </div>
  );
}

/** A slider from `min` to `max`, its value beside it. */
export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  shown,
  className = '',
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  shown?: string;
  className?: string;
}) {
  const fill = ((value - min) / Math.max(max - min, 1e-9)) * 100;
  return (
    <span className={`flex min-w-0 items-center gap-3 ${className}`}>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={shown}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ ['--fill' as string]: `${fill}%` }}
        className="min-w-0 flex-1"
      />
      {shown !== undefined && <span className="shrink-0 text-right text-small text-muted numbers">{shown}</span>}
    </span>
  );
}

/** The block that says "you changed this". Never without words for those who do not see it. */
export function EditedDot({ label = 'Edited' }: { label?: string }) {
  return <span role="img" aria-label={label} title={label} className="pk-dot" />;
}

/**
 * The top of a page: what it is, in plain words, then what one can do with it. Each page has one, so titles, filters
 * and actions are always in the same place.
 */
export function PageHead({
  title,
  note,
  filter,
  onFilter,
  placeholder = 'Filter',
  children,
}: {
  title: string;
  note: ReactNode;
  filter?: string;
  onFilter?: (text: string) => void;
  placeholder?: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex shrink-0 items-center gap-2 px-5 pt-3.5 pb-2.5">
      <div className="flex h-[34px] min-w-0 flex-1 items-baseline gap-3 leading-[34px]">
        <h1 className="max-w-[60%] shrink-0 truncate text-title leading-[inherit] font-semibold" title={title}>
          {title}
        </h1>
        <p className="min-w-0 truncate text-muted">{note}</p>
      </div>
      {children}
      {onFilter && <SearchField filter value={filter ?? ''} onChange={onFilter} placeholder={placeholder} />}
    </header>
  );
}

/** A window over the app, for one thing to settle. Esc and a click outside close it. */
export function Dialog({
  label,
  onClose,
  locked = false,
  className = 'w-[430px]',
  children,
}: {
  label: string;
  onClose: () => void;
  /** Work is under way: it cannot be closed yet. */
  locked?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        if (!locked) onClose();
      }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !locked) onClose();
      }}
      className={`pk pk-pop m-auto max-h-[88vh] max-w-[92vw] overflow-hidden text-text outline-none ${className}`}
    >
      {children}
    </dialog>
  );
}

/** A picked row's tick, where a colour alone would not be enough. */
export function Tick({ className = '' }: { className?: string }) {
  return <Check size={15} className={`text-accent ${className}`} aria-hidden />;
}

/** A small heading over a group of controls or rows. */
export function GroupTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h3 className={`text-small font-medium text-muted ${className}`}>{children}</h3>;
}

/** One value as a quiet label. */
export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-[22px] shrink-0 items-center rounded-tick bg-field px-1.5 text-status text-muted">
      {children}
    </span>
  );
}

/** A key as it is on the keyboard. */
export function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-tick bg-field px-1.5 font-sans text-status text-muted">
      {children}
    </kbd>
  );
}
