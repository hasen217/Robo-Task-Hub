import { useState, type ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import { Download, FileDown, RefreshCw, Shield, Upload, Users } from 'lucide-react';
import { toast } from 'sonner';
import { tasksApi } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { offlineQueueStorage } from '@/lib/storage';
import { exportTasksToCsv, exportTasksToJson, parseImportedTasksJson } from '@/lib/utils';
import type { Creator, Task, User } from '@/lib/types';

interface SettingsViewProps {
  user: User;
  tasks: Task[];
  creators: Creator[];
  pendingOfflineCount: number;
  onSyncNow: () => Promise<void>;
  onDownloadAllSop: () => Promise<void>;
  onTasksImported: () => Promise<void>;
}

export function SettingsView({
  user,
  tasks,
  creators,
  pendingOfflineCount,
  onSyncNow,
  onDownloadAllSop,
  onTasksImported,
}: SettingsViewProps) {
  const [importing, setImporting] = useState(false);
  const queued = offlineQueueStorage.getAll();

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const fallbackCreatorId = creators[0]?.id;
    if (!fallbackCreatorId) {
      toast.error('Please create at least one Creator before importing tasks.');
      return;
    }

    setImporting(true);
    try {
      const raw = await file.text();
      const payloads = parseImportedTasksJson(raw, fallbackCreatorId);
      for (const item of payloads) {
        await tasksApi.create(item);
      }
      toast.success(`Imported ${payloads.length} task${payloads.length > 1 ? 's' : ''}`);
      await onTasksImported();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid JSON import file');
    } finally {
      setImporting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="grid grid-cols-1 gap-5 lg:grid-cols-2"
    >
      {/* Workspace & Role Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Shared Workspace & Role Access
          </h2>
        </div>
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-950">
            <span className="text-slate-500 dark:text-slate-400">Signed in as</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {user.name} ({user.email})
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-950">
            <span className="text-slate-500 dark:text-slate-400">Permission Role</span>
            <span className="rounded-full bg-blue-500/15 px-3 py-0.5 text-xs font-bold uppercase text-blue-700 dark:text-blue-300">
              {user.role}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-950">
            <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Users className="h-4 w-4" />
              Active Creators
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {creators.filter((c) => c.status === 'active').length} / {creators.length}
            </span>
          </div>
        </div>
      </div>

      {/* Export / Import Data */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-white">
          Import, Export & Complete SOP
        </h2>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Back up your task database as JSON/CSV, bulk import tasks, or export a full SOP handbook.
        </p>

        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="primary"
            size="sm"
            onClick={() => void onDownloadAllSop()}
          >
            <FileDown className="h-4 w-4" />
            All Tasks SOP PDF
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              exportTasksToJson(tasks);
              toast.success('Exported tasks JSON');
            }}
          >
            <Download className="h-4 w-4" />
            Export JSON
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              exportTasksToCsv(tasks);
              toast.success('Exported tasks CSV');
            }}
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700">
            <Upload className="h-4 w-4" />
            {importing ? 'Importing...' : 'Import JSON'}
            <input
              type="file"
              accept="application/json,.json"
              disabled={importing}
              onChange={(e) => void handleImportJson(e)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Offline Sync Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Offline Sync Queue ({pendingOfflineCount})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Edits made offline are stored in localStorage and synced automatically when online.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={pendingOfflineCount === 0}
            onClick={() => void onSyncNow()}
          >
            <RefreshCw className="h-4 w-4" />
            Sync Now
          </Button>
        </div>

        {queued.length === 0 ? (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
            All changes are synced with the server.
          </p>
        ) : (
          <ul className="space-y-2 text-sm">
            {queued.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-2.5 dark:border-slate-800"
              >
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {item.label}
                </span>
                <span className="text-xs text-slate-400">{item.method}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.div>
  );
}
