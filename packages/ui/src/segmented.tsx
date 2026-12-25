import { cn } from './button';

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}

/** Switches between a few views of the same thing. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="w-fit shrink-0 rounded-lg border border-line bg-bg-card p-1">
      <div className="relative grid auto-cols-fr grid-flow-col">
        <span
          aria-hidden
          style={{
            width: `${100 / options.length}%`,
            translate: `${options.indexOf(value) * 100}% 0`,
          }}
          className="absolute inset-y-0 left-0 rounded-md bg-white/10 motion-safe:transition-[translate] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => onChange(option)}
            className={cn(
              'relative h-10 rounded-md px-3 text-sm font-medium text-text-muted hover:text-text-light sm:h-8',
              option === value && 'text-text-light',
            )}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
