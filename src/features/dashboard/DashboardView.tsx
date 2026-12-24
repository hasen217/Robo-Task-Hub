import { motion } from 'framer-motion';
import { CheckCircle2, ClipboardList, FileDown, Layers, Users, Workflow } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { DashboardSkeleton } from '@/components/ui/Skeleton';
import { cn, formatShortDate, PRIORITY_META, STATUS_META } from '@/lib/utils';
import type {
  CategoryBreakdown,
  DashboardStats,
  PriorityBreakdown,
  RecentTask,
} from '@/lib/types';

interface DashboardViewProps {
  loading: boolean;
  stats: DashboardStats | null;
  byCategory: CategoryBreakdown[];
  byPriority: PriorityBreakdown[];
  recentTasks: RecentTask[];
  onDownloadTaskSop: (taskId: number) => Promise<void>;
  onOpenSteps: (taskId: number) => void;
  onGoToTasks: () => void;
}

export function DashboardView({
  loading,
  stats,
  byCategory,
  byPriority,
  recentTasks,
  onDownloadTaskSop,
  onOpenSteps,
  onGoToTasks,
}: DashboardViewProps) {
  if (loading && !stats) {
    return <DashboardSkeleton />;
  }

  const maxCat = Math.max(1, ...byCategory.map((c) => c.count));
  const totalPriority = Math.max(
    1,
    byPriority.reduce((acc, item) => acc + item.count, 0)
  );

  const kpis = [
    {
      label: 'Total Tasks',
      value: stats?.total_tasks ?? 0,
      icon: ClipboardList,
      tone: 'from-blue-500/15 to-indigo-500/15 text-blue-600 dark:text-blue-400',
    },
    {
      label: 'Active Creators',
      value: stats?.total_creators ?? 0,
      icon: Users,
      tone: 'from-emerald-500/15 to-teal-500/15 text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Workflow Steps',
      value: stats?.total_steps ?? 0,
      icon: Workflow,
      tone: 'from-violet-500/15 to-purple-500/15 text-violet-600 dark:text-violet-400',
    },
    {
      label: 'Published SOPs',
      value: stats?.published ?? 0,
      icon: CheckCircle2,
      tone: 'from-amber-500/15 to-orange-500/15 text-amber-600 dark:text-amber-400',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04 }}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {kpi.value}
                  </p>
                </div>
                <div className={cn('rounded-xl bg-gradient-to-br p-2.5', kpi.tone)}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Tasks by Category
              </h2>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Distribution across engineering & robotics domains
              </p>
            </div>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>

          <div className="space-y-3.5">
            {byCategory.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">No category data yet.</p>
            ) : (
              byCategory.map((cat) => (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color || '#3b82f6' }}
                      />
                      {cat.name}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {cat.count}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.round((cat.count / maxCat) * 100)}%` }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: cat.color || '#3b82f6' }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Priority Breakdown
          </h2>
          <p className="mb-4 text-xs text-slate-400 dark:text-slate-500">
            Share of tasks by urgency level
          </p>

          <div className="space-y-3">
            {(['critical', 'high', 'medium', 'low'] as const).map((prio) => {
              const found = byPriority.find((p) => p.priority === prio);
              const count = found?.count ?? 0;
              const pct = Math.round((count / totalPriority) * 100);
              const meta = PRIORITY_META[prio];
              return (
                <div
                  key={prio}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center gap-2.5">
                    <span className={cn('h-2.5 w-2.5 rounded-full', meta.dotClass)} />
                    <span className="text-sm font-medium capitalize text-slate-700 dark:text-slate-200">
                      {meta.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">{pct}%</span>
                    <span className="min-w-[24px] text-right text-sm font-bold text-slate-900 dark:text-white">
                      {count}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Tasks + One-click SOP */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recent Tasks & Quick SOP Export
            </h2>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Download any task&apos;s step-by-step SOP directly
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={onGoToTasks}>
            Open Kanban Board
          </Button>
        </div>

        {recentTasks.length === 0 ? (
          <EmptyState
            title="No tasks created yet"
            description="Create your first robotics task or automation workflow to track progress and generate SOP PDFs."
            action={<Button onClick={onGoToTasks}>Create First Task</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-3 pr-4 font-semibold">Task</th>
                  <th className="py-3 pr-4 font-semibold">Creator</th>
                  <th className="py-3 pr-4 font-semibold">Status</th>
                  <th className="py-3 pr-4 font-semibold">Priority</th>
                  <th className="py-3 pr-4 font-semibold">Created</th>
                  <th className="py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {recentTasks.map((task) => {
                  const sMeta = STATUS_META[task.status];
                  const pMeta = PRIORITY_META[task.priority];
                  return (
                    <tr
                      key={task.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                        {task.title}
                      </td>
                      <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                        {task.creator_name}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={cn(
                            'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                            sMeta.badgeClass
                          )}
                        >
                          {sMeta.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={cn(
                            'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                            pMeta.badgeClass
                          )}
                        >
                          {pMeta.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">
                        {formatShortDate(task.created_at)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onOpenSteps(task.id)}
                          >
                            Steps
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => void onDownloadTaskSop(task.id)}
                          >
                            <FileDown className="h-3.5 w-3.5" />
                            SOP
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}
