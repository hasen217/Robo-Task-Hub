import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Clock, FileDown, Image as ImageIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { stepsApi } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { stepSchema } from '@/lib/schemas';
import type { Task, TaskStep } from '@/lib/types';

interface StepsViewProps {
  tasks: Task[];
  selectedTaskId: number | null;
  onSelectTaskId: (id: number) => void;
  onDownloadTaskSop: (taskId: number) => Promise<void>;
  onStepsChanged: () => void;
}

export function StepsView({
  tasks,
  selectedTaskId,
  onSelectTaskId,
  onDownloadTaskSop,
  onStepsChanged,
}: StepsViewProps) {
  const [steps, setSteps] = useState<TaskStep[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<TaskStep | null>(null);

  const [stepNumber, setStepNumber] = useState('');
  const [title, setTitle] = useState('');
  const [instruction, setInstruction] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState(5);
  const [imageCaption, setImageCaption] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const activeTaskId = selectedTaskId ?? tasks[0]?.id ?? null;

  useEffect(() => {
    if (!imageFile) {
      setImagePreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(imageFile);
    setImagePreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const loadSteps = async (taskId: number) => {
    setLoading(true);
    try {
      const rows = await stepsApi.listByTask(taskId);
      setSteps(rows);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load steps');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTaskId) {
      void loadSteps(activeTaskId);
    } else {
      setSteps([]);
    }
  }, [activeTaskId]);

  const openModal = (step: TaskStep | null) => {
    setFormError(null);
    setEditingStep(step);
    setStepNumber(step ? String(step.step_number) : '');
    setTitle(step?.title ?? '');
    setInstruction(step?.instruction ?? '');
    setEstimatedMinutes(step?.estimated_minutes ?? 5);
    setImageCaption(step?.image_caption ?? '');
    setImageFile(null);
    setRemoveImage(false);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTaskId) return;
    setFormError(null);

    const parsed = stepSchema.safeParse({
      task_id: activeTaskId,
      step_number: stepNumber ? Number(stepNumber) : null,
      title,
      instruction,
      estimated_minutes: Number(estimatedMinutes) || 0,
      image_caption: imageCaption,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid step data');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', parsed.data.title);
      fd.append('instruction', parsed.data.instruction);
      fd.append('estimated_minutes', String(parsed.data.estimated_minutes));
      if (parsed.data.image_caption) fd.append('image_caption', parsed.data.image_caption);
      if (imageFile) fd.append('image', imageFile);

      if (editingStep) {
        fd.append('step_number', String(parsed.data.step_number ?? editingStep.step_number));
        if (removeImage && !imageFile) fd.append('remove_image', 'true');
        await stepsApi.update(editingStep.id, fd);
        toast.success('Step updated');
      } else {
        fd.append('task_id', String(activeTaskId));
        if (parsed.data.step_number) fd.append('step_number', String(parsed.data.step_number));
        await stepsApi.create(fd);
        toast.success('Step added');
      }
      setModalOpen(false);
      await loadSteps(activeTaskId);
      onStepsChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save step');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (step: TaskStep) => {
    if (!activeTaskId) return;
    try {
      await stepsApi.remove(step.id);
      toast.success(`Removed Step ${step.step_number}`);
      await loadSteps(activeTaskId);
      onStepsChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete step');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active Task:
          </label>
          <select
            value={activeTaskId ?? ''}
            onChange={(e) => onSelectTaskId(Number(e.target.value))}
            aria-label="Choose task to manage steps"
            className="min-w-[220px] max-w-md flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-950"
          >
            {tasks.length === 0 ? (
              <option value="">No tasks available</option>
            ) : (
              tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {activeTaskId && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void onDownloadTaskSop(activeTaskId)}
            >
              <FileDown className="h-4 w-4" />
              Download Task SOP
            </Button>
          )}
          <Button size="sm" disabled={!activeTaskId} onClick={() => openModal(null)}>
            <Plus className="h-4 w-4" />
            Add Step
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={4} />
      ) : !activeTaskId ? (
        <EmptyState
          title="No task selected"
          description="Create a task first, then build its illustrated step-by-step workflow here."
        />
      ) : steps.length === 0 ? (
        <EmptyState
          title="No workflow steps yet"
          description="Add numbered instructions and optional reference photos. They appear automatically in the Task SOP PDF."
          action={
            <Button onClick={() => openModal(null)}>
              <Plus className="h-4 w-4" />
              Add First Step
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {steps.map((step) => (
            <div
              key={step.id}
              className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-start dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-sm font-bold text-white">
                {step.step_number}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {step.title}
                  </h3>
                  {step.estimated_minutes > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <Clock className="h-3 w-3" />
                      {step.estimated_minutes} min
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {step.instruction}
                </p>
                {step.image_path && (
                  <div className="mt-2 inline-block overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                    <img
                      src={step.image_path}
                      alt={step.image_caption || step.title}
                      className="max-h-48 w-auto object-cover"
                    />
                    {step.image_caption && (
                      <p className="bg-slate-50 px-3 py-1.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {step.image_caption}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => openModal(step)}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button variant="danger" size="sm" onClick={() => void handleDelete(step)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStep ? `Edit Step #${editingStep.step_number}` : 'Add Workflow Step'}
      >
        {formError && (
          <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-sm text-rose-700 dark:text-rose-300">
            {formError}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Step # (optional)
              </label>
              <input
                type="number"
                min={1}
                value={stepNumber}
                onChange={(e) => setStepNumber(e.target.value)}
                placeholder="Auto"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Est. Minutes
              </label>
              <input
                type="number"
                min={0}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Step Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Power on 24V bus and verify E-stop"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Instruction *
            </label>
            <textarea
              required
              rows={4}
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder="Detailed procedure, torque specs, expected LED state..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <ImageIcon className="h-3.5 w-3.5" />
              {editingStep?.image_path && !removeImage
                ? 'Replace Reference Image (JPG, PNG, WEBP, max 5 MB)'
                : 'Insert Reference Image (JPG, PNG, WEBP, max 5 MB)'}
            </label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setImageFile(file);
                if (file) setRemoveImage(false);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            {(imagePreviewUrl || (editingStep?.image_path && !removeImage)) && (
              <div className="mt-2.5 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-950">
                <img
                  src={imagePreviewUrl ?? editingStep?.image_path ?? ''}
                  alt={imageCaption || title || 'Step preview'}
                  className="h-24 w-auto max-w-[180px] rounded-lg object-cover"
                />
                <div className="flex flex-1 flex-col gap-1.5 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {imageFile ? imageFile.name : 'Current step image'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (imageFile) {
                        setImageFile(null);
                      } else {
                        setRemoveImage(true);
                      }
                    }}
                    className="w-fit cursor-pointer rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-medium text-rose-600 hover:bg-rose-500/20 dark:text-rose-300"
                  >
                    {imageFile ? 'Clear selected image' : 'Remove image'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Image Caption
            </label>
            <input
              type="text"
              value={imageCaption}
              onChange={(e) => setImageCaption(e.target.value)}
              placeholder="Optional photo caption"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {saving ? 'Saving...' : 'Save Step'}
            </Button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
}
