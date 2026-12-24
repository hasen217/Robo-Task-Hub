import { useMemo, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { motion } from 'framer-motion';
import {
  Calendar,
  CheckSquare,
  Clock,
  FileDown,
  GripVertical,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  Workflow,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { KanbanSkeleton } from '@/components/ui/Skeleton';
import { cn, formatShortDate, PRIORITY_META, STATUS_META } from '@/lib/utils';
import type { Task, TaskPriority, TaskStatus } from '@/lib/types';

interface TasksViewProps {
  loading: boolean;
  tasks: Task[];
  onCreateTask: () => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  onStatusChange: (task: Task, nextStatus: TaskStatus) => Promise<void>;
  onBulkStatusChange: (tasks: Task[], nextStatus: TaskStatus) => Promise<void>;
  onBulkDelete: (tasks: Task[]) => Promise<void>;
  onOpenSteps: (taskId: number) => void;
  onDownloadTaskSop: (taskId: number) => Promise<void>;
  onDownloadFilteredSop: (filters: {
    search?: string;
    status?: string;
    priority?: string;
    ids?: number[];
  }) => Promise<void>;
}

const COLUMNS: TaskStatus[] = ['draft', 'published', 'archived'];

function KanbanCard({
  task,
  onEdit,
  onDelete,
  onOpenSteps,
  onDownloadSop,
}: {
  task: Task;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onOpenSteps: (id: number) => void;
  onDownloadSop: (id: number) => Promise<void>;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `task-${task.id}`,
    data: { task },
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const pMeta = PRIORITY_META[task.priority];

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900',
        isDragging && 'z-30 opacity-85 shadow-xl ring-2 ring-blue-500'
      )}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold',
              pMeta.badgeClass
            )}
          >
            {pMeta.label}
          </span>
          {task.category_name && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: task.category_color ?? '#3b82f6' }}
              />
              {task.category_name}
            </span>
          )}
        </div>
        <button
          type="button"
          {...listeners}
          {...attributes}
          aria-label={`Drag ${task.title}`}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </div>

      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{task.title}</h3>
      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
          {task.description}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Workflow className="h-3.5 w-3.5" />
          {task.step_count ?? 0} steps
        </span>
        {task.estimated_minutes > 0 && (
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {task.estimated_minutes}m
          </span>
        )}
        {task.dueDate && (
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            {formatShortDate(task.dueDate)}
          </span>
        )}
        {task.recurrence && task.recurrence !== 'none' && (
          <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
            <Repeat className="h-3 w-3" />
            {task.recurrence}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {task.creator_name ?? 'Team'}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Download Task SOP PDF"
            onClick={() => void onDownloadSop(task.id)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Manage Steps"
            onClick={() => onOpenSteps(task.id)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <Workflow className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Edit Task"
            onClick={() => onEdit(task)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Delete Task"
            onClick={() => onDelete(task)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  tasks,
  onEdit,
  onDelete,
  onOpenSteps,
  onDownloadSop,
}: {
  status: TaskStatus;
  tasks: Task[];
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onOpenSteps: (id: number) => void;
  onDownloadSop: (id: number) => Promise<void>;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const meta = STATUS_META[status];

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-[380px] flex-col rounded-2xl border border-t-4 border-slate-200 bg-slate-100/70 p-3.5 transition-colors dark:border-slate-800 dark:bg-slate-900/50',
        meta.accentClass,
        isOver && 'ring-2 ring-blue-500/70 bg-blue-50/50 dark:bg-blue-950/20'
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{meta.columnTitle}</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.subtitle}</p>
        </div>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-700 shadow-2xs dark:bg-slate-800 dark:text-slate-200">
          {tasks.length}
        </span>
      </div>

      <div className="flex-1 space-y-3">
        {tasks.length === 0 ? (
          <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-400 dark:border-slate-700">
            Drop task here
          </div>
        ) : (
          tasks.map((task) => (
            <KanbanCard
              key={task.id}
              task={task}
              onEdit={onEdit}
              onDelete={onDelete}
              onOpenSteps={onOpenSteps}
              onDownloadSop={onDownloadSop}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function TasksView({
  loading,
  tasks,
  onCreateTask,
  onEditTask,
  onDeleteTask,
  onStatusChange,
  onBulkStatusChange,
  onBulkDelete,
  onOpenSteps,
  onDownloadTaskSop,
  onDownloadFilteredSop,
}: TasksViewProps) {
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [dueFilter, setDueFilter] = useState<'all' | 'has_due' | 'overdue'>('all');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const filteredTasks = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return tasks.filter((t) => {
      if (statusFilter && t.status !== statusFilter) return false;
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (dueFilter === 'has_due' && !t.dueDate) return false;
      if (dueFilter === 'overdue' && (!t.dueDate || t.dueDate >= today)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${t.title} ${t.description ?? ''} ${t.tags ?? ''} ${t.creator_name ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, search, statusFilter, priorityFilter, dueFilter]);

  const selectedTasks = useMemo(
    () => filteredTasks.filter((t) => selectedIds.includes(t.id)),
    [filteredTasks, selectedIds]
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const task = (active.data.current as { task?: Task } | undefined)?.task;
    const targetStatus = over.id as TaskStatus;
    if (!task || !COLUMNS.includes(targetStatus) || task.status === targetStatus) return;
    void onStatusChange(task, targetStatus);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredTasks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTasks.map((t) => t.id));
    }
  };

  if (loading && tasks.length === 0) {
    return <KanbanSkeleton />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks, tags, creators..."
              aria-label="Search tasks"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
            aria-label="Filter by priority"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={dueFilter}
            onChange={(e) => setDueFilter(e.target.value as 'all' | 'has_due' | 'overdue')}
            aria-label="Filter by due date"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="all">Any Due Date</option>
            <option value="has_due">Has Due Date</option>
            <option value="overdue">Overdue</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              aria-label="Kanban board view"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer',
                viewMode === 'kanban'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500'
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List table view"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer',
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500'
              )}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              void onDownloadFilteredSop({
                search: search.trim() || undefined,
                status: statusFilter || undefined,
                priority: priorityFilter || undefined,
              })
            }
          >
            <FileDown className="h-4 w-4" />
            Filtered SOP
          </Button>

          <Button size="sm" onClick={onCreateTask}>
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </div>

      {/* Bulk Action Bar in List mode */}
      {viewMode === 'list' && selectedTasks.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-sm">
          <span className="inline-flex items-center gap-2 font-semibold text-blue-700 dark:text-blue-300">
            <CheckSquare className="h-4 w-4" />
            {selectedTasks.length} task{selectedTasks.length > 1 ? 's' : ''} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                void onDownloadFilteredSop({ ids: selectedTasks.map((t) => t.id) })
              }
            >
              <FileDown className="h-3.5 w-3.5" />
              Download Selected SOP
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void onBulkStatusChange(selectedTasks, 'published');
                setSelectedIds([]);
              }}
            >
              Mark Published
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                void onBulkStatusChange(selectedTasks, 'archived');
                setSelectedIds([]);
              }}
            >
              Archive
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                void onBulkDelete(selectedTasks);
                setSelectedIds([]);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Selected
            </Button>
          </div>
        </div>
      )}

      {filteredTasks.length === 0 ? (
        <EmptyState
          title="No matching tasks"
          description="Adjust your search or filters, or create a new task to populate your board."
          action={
            <Button onClick={onCreateTask}>
              <Plus className="h-4 w-4" />
              Create Task
            </Button>
          }
        />
      ) : viewMode === 'kanban' ? (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {COLUMNS.map((colStatus) => (
              <KanbanColumn
                key={colStatus}
                status={colStatus}
                tasks={filteredTasks.filter((t) => t.status === colStatus)}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
                onOpenSteps={onOpenSteps}
                onDownloadSop={onDownloadTaskSop}
              />
            ))}
          </div>
        </DndContext>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all visible tasks"
                    checked={
                      filteredTasks.length > 0 && selectedIds.length === filteredTasks.length
                    }
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded accent-blue-600 cursor-pointer"
                  />
                </th>
                <th className="py-3 pr-4 font-semibold">Title</th>
                <th className="py-3 pr-4 font-semibold">Creator</th>
                <th className="py-3 pr-4 font-semibold">Priority</th>
                <th className="py-3 pr-4 font-semibold">Status</th>
                <th className="py-3 pr-4 font-semibold">Due</th>
                <th className="py-3 pr-4 font-semibold">Steps</th>
                <th className="py-3 pr-4 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.map((t) => {
                const pMeta = PRIORITY_META[t.priority];
                const sMeta = STATUS_META[t.status];
                return (
                  <tr
                    key={t.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${t.title}`}
                        checked={selectedIds.includes(t.id)}
                        onChange={() => toggleSelect(t.id)}
                        className="h-4 w-4 rounded accent-blue-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                      {t.title}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {t.creator_name}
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
                    <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">
                      {formatShortDate(t.dueDate)}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300">
                      {t.step_count ?? 0}
                    </td>
                    <td className="py-3 pr-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void onDownloadTaskSop(t.id)}
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          SOP
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => onOpenSteps(t.id)}>
                          Steps
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => onEditTask(t)}>
                          Edit
                        </Button>
                        <Button variant="danger" size="sm" onClick={() => onDeleteTask(t)}>
                          Del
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
    </motion.div>
  );
}
