import { useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Mail, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { creatorsApi } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { creatorSchema } from '@/lib/schemas';
import { cn } from '@/lib/utils';
import type { Creator, CreatorPayload } from '@/lib/types';

interface CreatorsViewProps {
  loading: boolean;
  creators: Creator[];
  onRefresh: () => Promise<void>;
}

export function CreatorsView({ loading, creators, onRefresh }: CreatorsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Creator | null>(null);
  const [form, setForm] = useState<CreatorPayload>({
    name: '',
    email: '',
    bio: '',
    status: 'active',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openModal = (creator: Creator | null) => {
    setError(null);
    setEditing(creator);
    setForm({
      name: creator?.name ?? '',
      email: creator?.email ?? '',
      bio: creator?.bio ?? '',
      status: creator?.status ?? 'active',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = creatorSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid creator details');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await creatorsApi.update(editing.id, parsed.data);
        toast.success('Creator updated');
      } else {
        await creatorsApi.create(parsed.data);
        toast.success('Creator added');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save creator');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (creator: Creator) => {
    if (!window.confirm(`Delete creator "${creator.name}" and their tasks?`)) return;
    try {
      await creatorsApi.remove(creator.id);
      toast.success(`Deleted ${creator.name}`);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete creator');
    }
  };

  if (loading && creators.length === 0) {
    return <TableSkeleton rows={4} />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Workflow Creators ({creators.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Engineers and robotics leads assigned to task SOPs
          </p>
        </div>
        <Button size="sm" onClick={() => openModal(null)}>
          <Plus className="h-4 w-4" />
          New Creator
        </Button>
      </div>

      {creators.length === 0 ? (
        <EmptyState
          title="No creators yet"
          description="Add a team creator before assigning tasks and SOPs."
          action={
            <Button onClick={() => openModal(null)}>
              <Plus className="h-4 w-4" />
              Add First Creator
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {creators.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white">
                      {c.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 dark:text-white">{c.name}</h3>
                      {c.email && (
                        <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Mail className="h-3 w-3" />
                          {c.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize',
                      c.status === 'active'
                        ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-500/30 bg-slate-500/15 text-slate-600 dark:text-slate-400'
                    )}
                  >
                    {c.status}
                  </span>
                </div>

                {c.bio && (
                  <p className="mt-3 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                    {c.bio}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {c.task_count ?? 0} assigned task{(c.task_count ?? 0) === 1 ? '' : 's'}
                </span>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openModal(c)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => void handleDelete(c)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'New Creator'}
        maxWidthClass="max-w-lg"
      >
        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Name *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Email
            </label>
            <input
              type="email"
              value={form.email ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Bio / Role
            </label>
            <textarea
              rows={3}
              value={form.bio ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Status
            </label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm((f) => ({ ...f, status: e.target.value as 'active' | 'inactive' }))
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {saving ? 'Saving...' : 'Save Creator'}
            </Button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
}
