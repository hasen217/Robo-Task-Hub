import { useEffect, useState, type FormEvent } from 'react';
import { Bell, MessageSquare, Repeat, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { taskSchema } from '@/lib/schemas';
import { draftStorage, taskExtrasStorage } from '@/lib/storage';
import { CATEGORIES } from '@/lib/utils';
import type { Creator, RecurrenceRule, Task, TaskExtraMeta, TaskPayload, User } from '@/lib/types';

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  editingTask: Task | null;
  creators: Creator[];
  currentUser: User;
  onSave: (payload: TaskPayload, existingId?: number) => Promise<void>;
}

const EMPTY_FORM: TaskPayload = {
  title: '',
  description: '',
  creator_id: 0,
  category_id: null,
  priority: 'medium',
  status: 'draft',
  difficulty: 'beginner',
  estimated_minutes: 15,
  tags: '',
  dueDate: '',
  recurrence: 'none',
  reminderAt: '',
};

export function TaskFormModal({
  open,
  onClose,
  editingTask,
  creators,
  currentUser,
  onSave,
}: TaskFormModalProps) {
  const [form, setForm] = useState<TaskPayload>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [extras, setExtras] = useState<TaskExtraMeta>({});

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingTask) {
      const meta = taskExtrasStorage.getForTask(editingTask.id);
      setExtras(meta);
      setForm({
        title: editingTask.title,
        description: editingTask.description ?? '',
        creator_id: editingTask.creator_id,
        category_id: editingTask.category_id ?? null,
        priority: editingTask.priority,
        status: editingTask.status,
        difficulty: editingTask.difficulty,
        estimated_minutes: editingTask.estimated_minutes,
        tags: editingTask.tags ?? '',
        dueDate: meta.dueDate ?? editingTask.dueDate ?? '',
        recurrence: meta.recurrence ?? editingTask.recurrence ?? 'none',
        reminderAt: meta.reminderAt ?? editingTask.reminderAt ?? '',
      });
      setDraftRestored(false);
      return;
    }

    const savedDraft = draftStorage.getTaskDraft();
    const defaultCreatorId = creators[0]?.id ?? 0;
    if (savedDraft && (savedDraft.title || savedDraft.description)) {
      setForm({
        ...EMPTY_FORM,
        creator_id: defaultCreatorId,
        ...savedDraft,
      });
      setDraftRestored(true);
    } else {
      setForm({ ...EMPTY_FORM, creator_id: defaultCreatorId });
      setDraftRestored(false);
    }
    setExtras({});
  }, [open, editingTask, creators]);

  // Auto-save draft while creating a new task
  useEffect(() => {
    if (!open || editingTask) return;
    const timer = window.setTimeout(() => {
      if (form.title.trim() || (form.description ?? '').trim()) {
        draftStorage.setTaskDraft(form);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [form, open, editingTask]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = taskSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check task fields');
      return;
    }

    setSaving(true);
    try {
      await onSave(parsed.data, editingTask?.id);
      if (!editingTask) {
        draftStorage.clearTaskDraft();
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task');
    } finally {
      setSaving(false);
    }
  };

  const handleAddComment = () => {
    if (!editingTask || !commentText.trim()) return;
    const updated = taskExtrasStorage.appendComment(
      editingTask.id,
      currentUser.name,
      commentText.trim()
    );
    setExtras(updated);
    setCommentText('');
  };

  const discardDraft = () => {
    draftStorage.clearTaskDraft();
    setForm({ ...EMPTY_FORM, creator_id: creators[0]?.id ?? 0 });
    setDraftRestored(false);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTask ? `Edit Task: ${editingTask.title}` : 'Create New Task'}
      subtitle={
        editingTask
          ? 'Update workflow details, schedule, and collaboration log'
          : 'Drafts auto-save locally while you type'
      }
    >
      {!editingTask && draftRestored && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2 text-xs text-blue-700 dark:text-blue-300">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Sparkles className="h-3.5 w-3.5" />
            Restored your auto-saved draft
          </span>
          <button type="button" onClick={discardDraft} className="font-semibold underline cursor-pointer">
            Discard
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Title *
          </label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="e.g., Calibrate 6-Axis Robotic Arm"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Description
          </label>
          <textarea
            rows={3}
            value={form.description ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Goal, safety precautions, or execution notes..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Creator *
            </label>
            <select
              required
              value={form.creator_id || ''}
              onChange={(e) => setForm((f) => ({ ...f, creator_id: Number(e.target.value) }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Select creator...</option>
              {creators.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Category
            </label>
            <select
              value={form.category_id ?? ''}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  category_id: e.target.value ? Number(e.target.value) : null,
                }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">No category</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Priority
            </label>
            <select
              value={form.priority}
              onChange={(e) =>
                setForm((f) => ({ ...f, priority: e.target.value as TaskPayload['priority'] }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Status
            </label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm((f) => ({ ...f, status: e.target.value as TaskPayload['status'] }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Difficulty
            </label>
            <select
              value={form.difficulty}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  difficulty: e.target.value as TaskPayload['difficulty'],
                }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Est. Minutes
            </label>
            <input
              type="number"
              min={0}
              value={form.estimated_minutes}
              onChange={(e) =>
                setForm((f) => ({ ...f, estimated_minutes: Math.max(0, Number(e.target.value)) }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Due Date
            </label>
            <input
              type="date"
              value={form.dueDate ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Repeat className="h-3 w-3" />
              Recurring
            </label>
            <select
              value={form.recurrence ?? 'none'}
              onChange={(e) =>
                setForm((f) => ({ ...f, recurrence: e.target.value as RecurrenceRule }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="none">One-time</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={form.tags ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              placeholder="robotics, calibration, lidar"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Bell className="h-3 w-3" />
              In-App Reminder
            </label>
            <input
              type="datetime-local"
              value={form.reminderAt ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, reminderAt: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        {editingTask && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <MessageSquare className="h-3.5 w-3.5" />
              Comments & Activity Log
            </div>
            <div className="mb-3 flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a team note or review comment..."
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <Button type="button" variant="secondary" size="sm" onClick={handleAddComment}>
                Post
              </Button>
            </div>
            <div className="max-h-32 space-y-1.5 overflow-y-auto text-xs">
              {(extras.comments ?? []).map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg bg-white px-2.5 py-1.5 dark:bg-slate-900"
                >
                  <span className="font-semibold text-slate-900 dark:text-white">{c.author}: </span>
                  <span className="text-slate-600 dark:text-slate-300">{c.text}</span>
                </div>
              ))}
              {(extras.activity ?? []).map((entry, idx) => (
                <p key={idx} className="text-slate-400 dark:text-slate-500">
                  {entry}
                </p>
              ))}
              {!extras.comments?.length && !extras.activity?.length && (
                <p className="text-slate-400">No comments or activity recorded yet.</p>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
