import { useState, type ReactNode } from 'react';
import {
  Bot,
  Calendar,
  FileDown,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Users,
  WifiOff,
  Workflow,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { AppView, Task, User } from '@/lib/types';

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User;
  onLogout: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  tasks: Task[];
  selectedTaskSopId: string;
  onSelectTaskSopId: (id: string) => void;
  onDownloadTaskSop: (taskId: number) => Promise<void>;
  onDownloadAllSop: () => Promise<void>;
  isOnline: boolean;
  pendingOfflineCount: number;
  onSyncNow: () => Promise<void>;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks & Kanban', icon: ListChecks },
  { id: 'steps', label: 'Workflow Steps', icon: Workflow },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'creators', label: 'Creators', icon: Users },
  { id: 'settings', label: 'Workspace & Data', icon: Settings },
];

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Operations Dashboard',
  tasks: 'Tasks & Kanban Board',
  steps: 'Step-by-Step Builder',
  calendar: 'Schedule & Due Dates',
  creators: 'Team Creators',
  settings: 'Workspace, Roles & Data',
};

export function AppShell({
  activeView,
  onNavigate,
  user,
  onLogout,
  theme,
  onToggleTheme,
  tasks,
  selectedTaskSopId,
  onSelectTaskSopId,
  onDownloadTaskSop,
  onDownloadAllSop,
  isOnline,
  pendingOfflineCount,
  onSyncNow,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [downloadingOne, setDownloadingOne] = useState(false);

  const handleAllClick = async () => {
    setDownloadingAll(true);
    try {
      await onDownloadAllSop();
    } finally {
      setDownloadingAll(false);
    }
  };

  const handleTaskWiseClick = async () => {
    const id = Number(selectedTaskSopId);
    if (!id) return;
    setDownloadingOne(true);
    try {
      await onDownloadTaskSop(id);
    } finally {
      setDownloadingOne(false);
    }
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                RoboTask Hub
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Automation Workspace
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer',
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="flex items-center gap-3 rounded-xl bg-slate-100/80 p-2.5 dark:bg-slate-800/60">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-violet-600 text-xs font-bold text-white">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {user.name}
            </p>
            <p className="truncate text-xs capitalize text-slate-500 dark:text-slate-400">
              {user.role}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 px-4 py-3 backdrop-blur-md sm:px-6 dark:border-slate-800/80 dark:bg-slate-950/80">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
                  {VIEW_TITLES[activeView]}
                </h1>
              </div>
            </div>

            {/* Right Controls: Task-wise SOP, All Tasks SOP, Offline status, Theme */}
            <div className="flex flex-wrap items-center gap-2">
              {!isOnline && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  <WifiOff className="h-3.5 w-3.5" />
                  Offline ({pendingOfflineCount} queued)
                </span>
              )}
              {isOnline && pendingOfflineCount > 0 && (
                <Button variant="secondary" size="sm" onClick={() => void onSyncNow()}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sync ({pendingOfflineCount})
                </Button>
              )}

              <div className="hidden items-center gap-1.5 sm:flex">
                <select
                  aria-label="Select task for SOP PDF"
                  value={selectedTaskSopId}
                  onChange={(e) => onSelectTaskSopId(e.target.value)}
                  className="max-w-[180px] rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <option value="">Task-wise SOP...</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.title}
                    </option>
                  ))}
                </select>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!selectedTaskSopId}
                  loading={downloadingOne}
                  onClick={() => void handleTaskWiseClick()}
                >
                  <FileDown className="h-3.5 w-3.5" />
                  {downloadingOne ? 'Generating...' : 'Task SOP'}
                </Button>
              </div>

              <Button
                variant="primary"
                size="sm"
                loading={downloadingAll}
                onClick={() => void handleAllClick()}
              >
                <FileDown className="h-3.5 w-3.5" />
                {downloadingAll ? 'Generating...' : 'All Tasks SOP'}
              </Button>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
