import React from 'react';

export const Logo: React.FC<{ size?: 'sm' | 'md' | 'lg'; showSubtitle?: boolean; subtitle?: string }> = ({
  size = 'md',
  showSubtitle = false,
  subtitle = 'Fleet Command',
}) => {
  const box = size === 'lg' ? 'h-10 w-10 rounded-xl' : size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-8 w-8 rounded-lg';
  const text = size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${box} bg-[#3B82F6] text-white flex items-center justify-center shrink-0 shadow-sm`}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" className="w-[58%] h-[58%]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 17L9 7l5 7 6-9" />
          <circle cx="4" cy="17" r="1.8" fill="currentColor" stroke="none" />
          <circle cx="9" cy="7" r="1.8" fill="currentColor" stroke="none" />
          <circle cx="14" cy="14" r="1.8" fill="currentColor" stroke="none" />
          <circle cx="20" cy="5" r="1.8" fill="currentColor" stroke="none" />
        </svg>
      </div>
      <div className="leading-tight min-w-0">
        <div className={`font-bold tracking-tight text-[#0F172A] dark:text-[#FAFAFA] ${text}`}>
          Fleet<span className="text-[#3B82F6]">Mind</span>
        </div>
        {showSubtitle && (
          <div className="text-[11px] font-medium text-[#64748B] dark:text-[#A1A1AA] truncate">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
