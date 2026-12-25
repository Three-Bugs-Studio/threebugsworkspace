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
    <div role="group" aria-label={label} className="inline-flex shrink-0 gap-1 rounded-lg border border-line bg-bg-card p-1">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn(
            'h-10 rounded-md px-3 text-sm font-medium text-text-muted hover:text-text-light sm:h-8',
            option === value && 'bg-white/10 text-text-light',
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
