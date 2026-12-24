import { useCallback, useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { creatorsApi, dashboardApi, pdfApi, tasksApi } from '@/api/client';
import { AppShell } from '@/components/layout/AppShell';
import { LandingAuth } from '@/features/auth/LandingAuth';
import { CalendarView } from '@/features/calendar/CalendarView';
import { CreatorsView } from '@/features/creators/CreatorsView';
import { DashboardView } from '@/features/dashboard/DashboardView';
import { SettingsView } from '@/features/settings/SettingsView';
import { StepsView } from '@/features/steps/StepsView';
import { TaskFormModal } from '@/features/tasks/TaskFormModal';
import { TasksView } from '@/features/tasks/TasksView';
import { useOnlineSync } from '@/hooks/useOnlineSync';
import { useTheme } from '@/hooks/useTheme';
import { authStorage } from '@/lib/storage';
import type {
  AppView,
  CategoryBreakdown,
  Creator,
  DashboardStats,
  PriorityBreakdown,
  RecentTask,
  Task,
  TaskPayload,
  TaskStatus,
  User,
} from '@/lib/types';

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<User | null>(() =>
    authStorage.getToken() ? authStorage.getUser() : null
  );
  const [activeView, setActiveView] = useState<AppView>('dashboard');

  const [loadingData, setLoadingData] = useState(false);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [byCategory, setByCategory] = useState<CategoryBreakdown[]>([]);
  const [byPriority, setByPriority] = useState<PriorityBreakdown[]>([]);
  const [recentTasks, setRecentTasks] = useState<RecentTask[]>([]);

  const [selectedTaskSopId, setSelectedTaskSopId] = useState('');
  const [activeStepTaskId, setActiveStepTaskId] = useState<number | null>(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    if (!authStorage.getToken()) return;
    setLoadingData(true);
    try {
      const [taskRows, creatorRows, dashStats, catRows, prioRows, recentRows] =
        await Promise.all([
          tasksApi.list(),
          creatorsApi.list(),
          dashboardApi.getStats().catch(() => null),
          dashboardApi.getByCategory().catch(() => []),
          dashboardApi.getByPriority().catch(() => []),
          dashboardApi.getRecentTasks().catch(() => []),
        ]);

      setTasks(taskRows);
      setCreators(creatorRows);
      if (dashStats) setStats(dashStats);
      setByCategory(catRows);
      setByPriority(prioRows);
      setRecentTasks(recentRows);

      if (!selectedTaskSopId && taskRows[0]) {
        setSelectedTaskSopId(String(taskRows[0].id));
      }
      if (!activeStepTaskId && taskRows[0]) {
        setActiveStepTaskId(taskRows[0].id);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load workspace');
    } finally {
      setLoadingData(false);
    }
  }, [activeStepTaskId, selectedTaskSopId]);

  const { isOnline, pendingCount, syncNow } = useOnlineSync(() => {
    void loadWorkspaceData();
  });

  useEffect(() => {
    if (user) {
      void loadWorkspaceData();
    }
  }, [user, loadWorkspaceData]);

  useEffect(() => {
    const handleUnauth = () => {
      setUser(null);
      toast.error('Session expired. Please sign in again.');
    };
    window.addEventListener('rth:unauthorized', handleUnauth);
    return () => window.removeEventListener('rth:unauthorized', handleUnauth);
  }, []);

  const handleLogout = () => {
    authStorage.clearSession();
    setUser(null);
    toast.info('Signed out');
  };

  const handleDownloadTaskSop = async (taskId: number) => {
    try {
      const filename = await pdfApi.downloadTaskSop(taskId);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'SOP PDF download failed');
    }
  };

  const handleDownloadAllSop = async (filters?: {
    search?: string;
    status?: string;
    priority?: string;
    ids?: number[];
  }) => {
    try {
      const filename = await pdfApi.downloadAllSop(filters);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'All Tasks SOP download failed');
    }
  };

  const handleSaveTask = async (payload: TaskPayload, existingId?: number) => {
    if (existingId) {
      const res = await tasksApi.update(existingId, payload);
      toast.success(res.offline ? 'Task update queued offline' : 'Task updated');
    } else {
      const res = await tasksApi.create(payload);
      toast.success(res.offline ? 'Task creation queued offline' : 'Task created');
    }
    await loadWorkspaceData();
  };

  const handleStatusChange = async (task: Task, nextStatus: TaskStatus) => {
    // Optimistic board move
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
    );
    try {
      await tasksApi.update(task.id, {
        title: task.title,
        description: task.description ?? '',
        creator_id: task.creator_id,
        category_id: task.category_id ?? null,
        priority: task.priority,
        status: nextStatus,
        difficulty: task.difficulty,
        estimated_minutes: task.estimated_minutes,
        tags: task.tags ?? '',
        dueDate: task.dueDate,
        recurrence: task.recurrence,
        reminderAt: task.reminderAt,
      });
      toast.success(`Moved "${task.title}" to ${nextStatus}`);
      await loadWorkspaceData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to move task');
      await loadWorkspaceData();
    }
  };

  const handleDeleteTaskWithUndo = (task: Task) => {
    // Remove optimistically; execute actual DELETE after undo window unless cancelled
    setTasks((prev) => prev.filter((t) => t.id !== task.id));
    let undone = false;

    const timer = window.setTimeout(() => {
      if (undone) return;
      void tasksApi
        .remove(task.id, task.title)
        .then(() => loadWorkspaceData())
        .catch((err) => {
          toast.error(err instanceof Error ? err.message : 'Failed to delete task');
          void loadWorkspaceData();
        });
    }, 4500);

    toast(`Deleted "${task.title}"`, {
      action: {
        label: 'Undo',
        onClick: () => {
          undone = true;
          window.clearTimeout(timer);
          setTasks((prev) => [task, ...prev]);
          toast.success(`Restored "${task.title}"`);
        },
      },
    });
  };

  const handleBulkStatusChange = async (selected: Task[], nextStatus: TaskStatus) => {
    try {
      await Promise.all(
        selected.map((task) =>
          tasksApi.update(task.id, {
            title: task.title,
            description: task.description ?? '',
            creator_id: task.creator_id,
            category_id: task.category_id ?? null,
            priority: task.priority,
            status: nextStatus,
            difficulty: task.difficulty,
            estimated_minutes: task.estimated_minutes,
            tags: task.tags ?? '',
            dueDate: task.dueDate,
            recurrence: task.recurrence,
            reminderAt: task.reminderAt,
          })
        )
      );
      toast.success(`Updated ${selected.length} tasks to ${nextStatus}`);
      await loadWorkspaceData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk update failed');
    }
  };

  const handleBulkDelete = async (selected: Task[]) => {
    try {
      await Promise.all(selected.map((t) => tasksApi.remove(t.id, t.title)));
      toast.success(`Deleted ${selected.length} tasks`);
      await loadWorkspaceData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk delete failed');
    }
  };

  const handleOpenSteps = (taskId: number) => {
    setActiveStepTaskId(taskId);
    setSelectedTaskSopId(String(taskId));
    setActiveView('steps');
  };

  return (
    <>
      <Toaster richColors position="top-right" theme={theme} />
      {!user ? (
        <LandingAuth
          onAuthenticated={(u) => setUser(u)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      ) : (
        <AppShell
          activeView={activeView}
          onNavigate={setActiveView}
          user={user}
          onLogout={handleLogout}
          theme={theme}
          onToggleTheme={toggleTheme}
          tasks={tasks}
          selectedTaskSopId={selectedTaskSopId}
          onSelectTaskSopId={setSelectedTaskSopId}
          onDownloadTaskSop={handleDownloadTaskSop}
          onDownloadAllSop={() => handleDownloadAllSop()}
          isOnline={isOnline}
          pendingOfflineCount={pendingCount}
          onSyncNow={syncNow}
        >
          {activeView === 'dashboard' && (
            <DashboardView
              loading={loadingData}
              stats={stats}
              byCategory={byCategory}
              byPriority={byPriority}
              recentTasks={recentTasks}
              onDownloadTaskSop={handleDownloadTaskSop}
              onOpenSteps={handleOpenSteps}
              onGoToTasks={() => setActiveView('tasks')}
            />
          )}

          {activeView === 'tasks' && (
            <TasksView
              loading={loadingData}
              tasks={tasks}
              onCreateTask={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              onEditTask={(t) => {
                setEditingTask(t);
                setTaskModalOpen(true);
              }}
              onDeleteTask={handleDeleteTaskWithUndo}
              onStatusChange={handleStatusChange}
              onBulkStatusChange={handleBulkStatusChange}
              onBulkDelete={handleBulkDelete}
              onOpenSteps={handleOpenSteps}
              onDownloadTaskSop={handleDownloadTaskSop}
              onDownloadFilteredSop={handleDownloadAllSop}
            />
          )}

          {activeView === 'steps' && (
            <StepsView
              tasks={tasks}
              selectedTaskId={activeStepTaskId}
              onSelectTaskId={(id) => {
                setActiveStepTaskId(id);
                setSelectedTaskSopId(String(id));
              }}
              onDownloadTaskSop={handleDownloadTaskSop}
              onStepsChanged={() => void loadWorkspaceData()}
            />
          )}

          {activeView === 'calendar' && (
            <CalendarView
              tasks={tasks}
              onEditTask={(t) => {
                setEditingTask(t);
                setTaskModalOpen(true);
              }}
            />
          )}

          {activeView === 'creators' && (
            <CreatorsView
              loading={loadingData}
              creators={creators}
              onRefresh={loadWorkspaceData}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              user={user}
              tasks={tasks}
              creators={creators}
              pendingOfflineCount={pendingCount}
              onSyncNow={syncNow}
              onDownloadAllSop={() => handleDownloadAllSop()}
              onTasksImported={loadWorkspaceData}
            />
          )}

          <TaskFormModal
            open={taskModalOpen}
            onClose={() => setTaskModalOpen(false)}
            editingTask={editingTask}
            creators={creators}
            currentUser={user}
            onSave={handleSaveTask}
          />
        </AppShell>
      )}
    </>
  );
}

export default App;
