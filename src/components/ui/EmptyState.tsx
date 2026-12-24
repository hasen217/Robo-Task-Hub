import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900/40">
      <svg
        viewBox="0 0 120 96"
        className="mb-4 h-24 w-28 text-blue-500/80"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="14"
          y="16"
          width="92"
          height="64"
          rx="12"
          className="fill-blue-50 stroke-blue-200 dark:fill-slate-800 dark:stroke-slate-700"
          strokeWidth="2"
        />
        <rect x="26" y="30" width="44" height="8" rx="4" className="fill-blue-200 dark:fill-slate-700" />
        <rect x="26" y="46" width="68" height="6" rx="3" className="fill-slate-200 dark:fill-slate-700/70" />
        <rect x="26" y="58" width="52" height="6" rx="3" className="fill-slate-200 dark:fill-slate-700/70" />
        <circle cx="92" cy="24" r="14" className="fill-blue-600" />
        <path
          d="M86 24h12M92 18v12"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
