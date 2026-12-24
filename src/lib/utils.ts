import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Category, Task, TaskPayload, TaskPriority, TaskStatus } from './types';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const CATEGORIES: Category[] = [
  { id: 1, name: 'Automation', color: '#3b82f6' },
  { id: 2, name: 'Robotics', color: '#10b981' },
  { id: 3, name: 'AI', color: '#8b5cf6' },
  { id: 4, name: 'Maintenance', color: '#f59e0b' },
  { id: 5, name: 'Safety', color: '#ef4444' },
];

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; badgeClass: string; dotClass: string }
> = {
  low: {
    label: 'Low',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-500',
  },
  medium: {
    label: 'Medium',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-500',
  },
  high: {
    label: 'High',
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
    dotClass: 'bg-orange-500',
  },
  critical: {
    label: 'Critical',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    dotClass: 'bg-rose-500',
  },
};

export const STATUS_META: Record<
  TaskStatus,
  { label: string; columnTitle: string; subtitle: string; badgeClass: string; accentClass: string }
> = {
  draft: {
    label: 'Draft',
    columnTitle: 'Drafts & Backlog',
    subtitle: 'Planned tasks & workflows in progress',
    badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    accentClass: 'border-t-blue-500',
  },
  published: {
    label: 'Published',
    columnTitle: 'Published & Active',
    subtitle: 'Ready for team execution & SOP export',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    accentClass: 'border-t-emerald-500',
  },
  archived: {
    label: 'Archived',
    columnTitle: 'Completed & Archived',
    subtitle: 'Finished or retired task workflows',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
    accentClass: 'border-t-slate-400',
  },
};

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportTasksToJson(tasks: Task[]): void {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: 'application/json' });
  triggerFileDownload(blob, 'robotask-hub-tasks.json');
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTasksToCsv(tasks: Task[]): void {
  const headers = [
    'id',
    'title',
    'description',
    'priority',
    'status',
    'difficulty',
    'estimated_minutes',
    'tags',
    'dueDate',
    'recurrence',
    'creator_name',
    'category_name',
  ];
  const lines = [
    headers.join(','),
    ...tasks.map((task) =>
      [
        task.id,
        task.title,
        task.description ?? '',
        task.priority,
        task.status,
        task.difficulty,
        task.estimated_minutes,
        task.tags ?? '',
        task.dueDate ?? '',
        task.recurrence ?? 'none',
        task.creator_name ?? '',
        task.category_name ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, 'robotask-hub-tasks.csv');
}

export function parseImportedTasksJson(raw: string, fallbackCreatorId: number): TaskPayload[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error('JSON file must contain an array of tasks.');
  }
  return parsed.map((item) => {
    const rec = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
    const title = typeof rec.title === 'string' ? rec.title.trim() : '';
    if (title.length < 3) {
      throw new Error('Every imported task needs a title of at least 3 characters.');
    }
    const priority = ['low', 'medium', 'high', 'critical'].includes(String(rec.priority))
      ? (rec.priority as TaskPayload['priority'])
      : 'medium';
    const status = ['draft', 'published', 'archived'].includes(String(rec.status))
      ? (rec.status as TaskPayload['status'])
      : 'draft';
    const difficulty = ['beginner', 'intermediate', 'advanced'].includes(String(rec.difficulty))
      ? (rec.difficulty as TaskPayload['difficulty'])
      : 'beginner';

    return {
      title,
      description: typeof rec.description === 'string' ? rec.description : '',
      creator_id:
        typeof rec.creator_id === 'number' && rec.creator_id > 0
          ? rec.creator_id
          : fallbackCreatorId,
      category_id:
        typeof rec.category_id === 'number' && rec.category_id > 0 ? rec.category_id : null,
      priority,
      status,
      difficulty,
      estimated_minutes:
        typeof rec.estimated_minutes === 'number' && rec.estimated_minutes >= 0
          ? rec.estimated_minutes
          : 0,
      tags: typeof rec.tags === 'string' ? rec.tags : '',
      dueDate: typeof rec.dueDate === 'string' ? rec.dueDate : undefined,
      recurrence:
        rec.recurrence === 'daily' || rec.recurrence === 'weekly' || rec.recurrence === 'monthly'
          ? rec.recurrence
          : 'none',
    };
  });
}
