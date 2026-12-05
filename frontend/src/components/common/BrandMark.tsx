import React from 'react';
import { cn } from '../../utils/cn';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 'md',
  showTagline = false,
  className,
}) => {
  const iconSize = size === 'lg' ? 'h-10 w-10' : size === 'sm' ? 'h-8 w-8' : 'h-8.5 w-8.5';
  const titleClass =
    size === 'lg'
      ? 'text-[21px] font-bold'
      : size === 'sm'
        ? 'text-[16.5px] font-semibold'
        : 'text-[19.5px] font-semibold';

  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className={cn(
          'relative flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-indigo-500 to-cyan-400 p-[1px] shadow-[0_0_16px_-4px_rgba(59,130,246,0.55)]',
          iconSize === 'h-8.5 w-8.5' ? 'h-[34px] w-[34px]' : iconSize
        )}
      >
        <span className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#060C1E]">
          <svg viewBox="0 0 32 32" fill="none" className="h-[18px] w-[18px]" aria-hidden="true">
            <path
              d="M16 3.5L26 7.8V15.4C26 21.7 21.7 26.8 16 28.6C10.3 26.8 6 21.7 6 15.4V7.8L16 3.5Z"
              stroke="url(#ss-shield-neon)"
              strokeWidth="1.9"
            />
            <circle cx="11.5" cy="15.5" r="2.2" fill="#60A5FA" />
            <circle cx="20.5" cy="15.5" r="2.2" fill="#22D3EE" />
            <path
              d="M13.7 15.5H18.3"
              stroke="#E2E8F0"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient
                id="ss-shield-neon"
                x1="6"
                y1="4"
                x2="26"
                y2="28"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#60A5FA" />
                <stop offset="0.5" stopColor="#8B5CF6" />
                <stop offset="1" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
          </svg>
        </span>
      </span>
      <span className="flex flex-col leading-none">
        <span className={cn('font-display tracking-tight text-ink', titleClass)}>
          Sakshya
          <span className="bg-gradient-to-r from-accent-bright via-violet-neon to-teal bg-clip-text text-transparent">
            Setu
          </span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[11px] font-medium tracking-wide text-ink-muted">
            Evidence Intelligence
          </span>
        )}
      </span>
    </div>
  );
};
