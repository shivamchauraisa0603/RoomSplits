import React from 'react';

interface RoomsplitsKeyMarkProps {
  className?: string;
}

export function RoomsplitsKeyMark({ className = 'w-11 h-7 text-white' }: RoomsplitsKeyMarkProps) {
  return (
    <svg
      viewBox="0 0 130 70"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 52 V15 H78 C83 4 97 2 106 7 C113 10 116 15 117 18 C122 20 123 28 117 30 C116 33 113 38 106 41 C97 46 83 44 78 33 H71"
        stroke="currentColor"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M28 15 V49" stroke="currentColor" strokeWidth="5.2" strokeLinecap="square" />
      <path d="M44 15 V62" stroke="currentColor" strokeWidth="5.2" strokeLinecap="square" />
      <path d="M59 15 V46" stroke="currentColor" strokeWidth="5.2" strokeLinecap="square" />

      <rect x="93" y="16" width="8.5" height="16" rx="4.25" stroke="currentColor" strokeWidth="3.6" />

      <rect x="18" y="23" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.92" />
      <rect x="18" y="32" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.72" />
      <rect x="18" y="41" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.52" />

      <rect x="34" y="23" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.92" />
      <rect x="34" y="32" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.78" />
      <rect x="34" y="41" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.62" />
      <rect x="34" y="50" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.48" />

      <rect x="49.5" y="23" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.92" />
      <rect x="49.5" y="32" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.65" />

      <rect x="64" y="23" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.88" />
      <rect x="64" y="32" width="4" height="4" rx="0.6" fill="currentColor" opacity="0.58" />
    </svg>
  );
}

interface RoomsplitsLogoProps {
  subtitle?: string;
  badgeText?: string;
  compact?: boolean;
}

export function RoomsplitsLogo({ subtitle, badgeText, compact = false }: RoomsplitsLogoProps) {
  return (
    <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
      <div
        className={`${
          compact ? 'h-8 px-2 rounded-lg' : 'h-8 sm:h-10 px-1.5 sm:px-2.5 rounded-lg sm:rounded-xl'
        } bg-[#131829] border border-[#252d47] flex items-center justify-center shadow-sm`}
      >
        <RoomsplitsKeyMark
          className={compact ? 'w-8 sm:w-9 h-5 text-white' : 'w-8 sm:w-11 h-5 sm:h-[26px] text-white'}
        />
      </div>
      <div className="flex flex-col min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[14px] sm:text-headline-sm font-extrabold tracking-wide text-[#131829] leading-none uppercase">
            Roomsplits
          </span>
          {badgeText && (
            <span className="hidden sm:inline px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-label-sm uppercase tracking-wider">
              {badgeText}
            </span>
          )}
        </div>
        {subtitle && (
          <span className="hidden sm:block text-label-sm text-primary font-semibold tracking-wider uppercase mt-0.5">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
