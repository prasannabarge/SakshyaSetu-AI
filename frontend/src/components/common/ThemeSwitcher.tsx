import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTheme, type ThemeMode } from '../../hooks/useTheme';
import { cn } from '../../utils/cn';

const MODES: Array<{
  id: ThemeMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'system', label: 'System', icon: Monitor },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
];

interface ThemeSwitcherProps {
  idSuffix?: string;
  compact?: boolean;
  className?: string;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  idSuffix = 'global',
  compact = false,
  className,
}) => {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Color theme"
      className={cn(
        'inline-flex shrink-0 items-center rounded-lg border border-border bg-surface-subtle p-0.5 backdrop-blur-sm',
        className
      )}
    >
      {MODES.map((mode) => {
        const active = theme === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            onClick={() => setTheme(mode.id)}
            aria-label={`${mode.label} theme`}
            aria-pressed={active}
            title={`${mode.label} theme`}
            className={cn(
              'relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[13px] font-medium leading-4 transition-colors',
              active ? 'text-ink' : 'text-ink-muted hover:text-ink'
            )}
          >
            {active && (
              <motion.span
                layoutId={`themePill-${idSuffix}`}
                className="absolute inset-0 rounded-md border border-border-strong bg-surface-elevated shadow-xs"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            )}
            <mode.icon className={cn('relative h-3.5 w-3.5 shrink-0', active && 'text-teal')} />
            {!compact && <span className="relative hidden xl:inline">{mode.label}</span>}
          </button>
        );
      })}
    </div>
  );
};
