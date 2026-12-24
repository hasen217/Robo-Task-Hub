import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn, PRIORITY_META } from '@/lib/utils';
import type { Task } from '@/lib/types';

interface CalendarViewProps {
  tasks: Task[];
  onEditTask: (task: Task) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({ tasks, onEditTask }: CalendarViewProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const days = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ dateKey: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateKey: `${year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [year, month]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of tasks) {
      const dateStr = t.dueDate || t.created_at?.slice(0, 10);
      if (!dateStr) continue;
      if (!map.has(dateStr)) map.set(dateStr, []);
      map.get(dateStr)!.push(t);
    }
    return map;
  }, [tasks]);

  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{monthLabel}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tasks plotted by due date (or creation date when unscheduled)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const now = new Date();
              setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
          >
            Today
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2.5">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {days.map((cell, idx) => {
            const list = cell.dateKey ? tasksByDate.get(cell.dateKey) ?? [] : [];
            const isToday = cell.dateKey === todayKey;
            return (
              <div
                key={idx}
                className={cn(
                  'min-h-[108px] border-r border-b border-slate-100 p-2 dark:border-slate-800/80',
                  !cell.dateKey && 'bg-slate-50/50 dark:bg-slate-950/40'
                )}
              >
                {cell.dayNum && (
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                        isToday
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      )}
                    >
                      {cell.dayNum}
                    </span>
                  </div>
                )}

                <div className="space-y-1">
                  {list.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onEditTask(t)}
                      className={cn(
                        'flex w-full items-center gap-1 truncate rounded-lg border px-1.5 py-1 text-left text-[11px] font-medium transition hover:opacity-85 cursor-pointer',
                        PRIORITY_META[t.priority].badgeClass
                      )}
                    >
                      {t.recurrence && t.recurrence !== 'none' && (
                        <Repeat className="h-2.5 w-2.5 shrink-0" />
                      )}
                      <span className="truncate">{t.title}</span>
                    </button>
                  ))}
                  {list.length > 3 && (
                    <p className="px-1 text-[10px] font-medium text-slate-400">
                      +{list.length - 3} more
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
