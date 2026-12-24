import {
  demoAuthApi,
  demoCreatorsApi,
  demoDashboardApi,
  demoPdfApi,
  demoStepsApi,
  demoTasksApi,
} from '@/api/demo';
import {
  authStorage,
  cacheStorage,
  offlineQueueStorage,
  taskExtrasStorage,
} from '@/lib/storage';
import { triggerFileDownload } from '@/lib/utils';
import type {
  CategoryBreakdown,
  Creator,
  CreatorPayload,
  DashboardStats,
  OfflineMutation,
  PriorityBreakdown,
  RecentTask,
  Task,
  TaskPayload,
  TaskStep,
  User,
} from '@/lib/types';

export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = authStorage.getToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    authStorage.clearSession();
    window.dispatchEvent(new CustomEvent('rth:unauthorized'));
    throw new ApiError('Session expired. Please sign in again.', 401);
  }

  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const obj = data as { error?: string; errors?: string[] };
    const fallback =
      res.status >= 500
        ? 'Cannot reach the API server or database. Make sure MySQL (MySQL80) and the backend server (npm run dev) are running.'
        : 'Request failed';
    const message = obj.error || (obj.errors && obj.errors.join(', ')) || fallback;
    throw new ApiError(message, res.status);
  }

  return data as T;
}

function enrichTasks(tasks: Task[]): Task[] {
  const extrasMap = taskExtrasStorage.getMap();
  return tasks.map((t) => {
    const extra = extrasMap[t.id];
    if (!extra) return t;
    return {
      ...t,
      dueDate: extra.dueDate,
      recurrence: extra.recurrence ?? 'none',
      reminderAt: extra.reminderAt,
    };
  });
}

export function queueOfflineMutation(mutation: Omit<OfflineMutation, 'id' | 'createdAt'>): void {
  offlineQueueStorage.push({
    ...mutation,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  });
  window.dispatchEvent(new CustomEvent('rth:offline-queue-updated'));
}

export async function flushOfflineQueue(): Promise<number> {
  const items = offlineQueueStorage.getAll();
  if (!items.length || !navigator.onLine) return 0;

  const remaining: OfflineMutation[] = [];
  let synced = 0;

  for (const item of items) {
    try {
      await request(item.url, {
        method: item.method,
        body: item.body !== undefined ? JSON.stringify(item.body) : undefined,
      });
      synced += 1;
    } catch (err) {
      // Keep items that failed due to network; drop 4xx client conflicts
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        continue;
      }
      remaining.push(item);
    }
  }

  offlineQueueStorage.setAll(remaining);
  window.dispatchEvent(new CustomEvent('rth:offline-queue-updated'));
  return synced;
}

export const authApi = {
  login: (email: string, password: string) =>
    IS_DEMO_MODE
      ? demoAuthApi.login(email, password)
      : request<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }),
  register: (name: string, email: string, password: string) =>
    IS_DEMO_MODE
      ? demoAuthApi.register(name, email, password)
      : request<{ id: number; message: string }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password }),
        }),
  seedDefaultAdmin: () =>
    IS_DEMO_MODE
      ? demoAuthApi.seedDefaultAdmin()
      : request<{ message: string }>('/api/auth/seed', {
          method: 'POST',
        }),
};

export const dashboardApi = {
  getStats: () =>
    IS_DEMO_MODE
      ? demoDashboardApi.getStats()
      : request<DashboardStats>('/api/dashboard/stats'),
  getByCategory: () =>
    IS_DEMO_MODE
      ? demoDashboardApi.getByCategory()
      : request<CategoryBreakdown[]>('/api/dashboard/by-category'),
  getByPriority: () =>
    IS_DEMO_MODE
      ? demoDashboardApi.getByPriority()
      : request<PriorityBreakdown[]>('/api/dashboard/by-priority'),
  getRecentTasks: () =>
    IS_DEMO_MODE
      ? demoDashboardApi.getRecentTasks()
      : request<RecentTask[]>('/api/dashboard/recent-tasks'),
};

export const tasksApi = {
  list: async (filters?: { search?: string; status?: string; priority?: string }): Promise<Task[]> => {
    if (IS_DEMO_MODE) {
      return enrichTasks(await demoTasksApi.list(filters));
    }
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.priority) params.set('priority', filters.priority);
    const qs = params.toString();
    try {
      const rows = await request<Task[]>(`/api/tasks${qs ? `?${qs}` : ''}`);
      const enriched = enrichTasks(rows);
      if (!qs) cacheStorage.setTasks(enriched);
      return enriched;
    } catch (err) {
      if (!navigator.onLine) {
        const cached = enrichTasks(cacheStorage.getTasks());
        return cached.filter((t) => {
          if (filters?.status && t.status !== filters.status) return false;
          if (filters?.priority && t.priority !== filters.priority) return false;
          if (filters?.search) {
            const q = filters.search.toLowerCase();
            return (
              t.title.toLowerCase().includes(q) ||
              (t.description ?? '').toLowerCase().includes(q)
            );
          }
          return true;
        });
      }
      throw err;
    }
  },
  get: async (id: number): Promise<Task> => {
    if (IS_DEMO_MODE) {
      return enrichTasks([await demoTasksApi.get(id)])[0];
    }
    const task = await request<Task>(`/api/tasks/${id}`);
    return enrichTasks([task])[0];
  },
  create: async (payload: TaskPayload): Promise<{ id: number; offline?: boolean }> => {
    const { dueDate, recurrence, reminderAt, ...apiBody } = payload;
    if (IS_DEMO_MODE) {
      const created = await demoTasksApi.create(payload);
      taskExtrasStorage.setForTask(created.id, { dueDate, recurrence, reminderAt });
      taskExtrasStorage.appendActivity(created.id, 'Task created (demo)');
      return created;
    }
    if (!navigator.onLine) {
      queueOfflineMutation({
        method: 'POST',
        url: '/api/tasks',
        body: apiBody,
        label: `Create "${payload.title}"`,
      });
      return { id: -Date.now(), offline: true };
    }
    const created = await request<{ id: number }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(apiBody),
    });
    taskExtrasStorage.setForTask(created.id, { dueDate, recurrence, reminderAt });
    taskExtrasStorage.appendActivity(created.id, 'Task created');
    return created;
  },
  update: async (id: number, payload: TaskPayload): Promise<{ offline?: boolean }> => {
    const { dueDate, recurrence, reminderAt, ...apiBody } = payload;
    taskExtrasStorage.setForTask(id, { dueDate, recurrence, reminderAt });
    taskExtrasStorage.appendActivity(id, `Updated (${payload.status} / ${payload.priority})`);
    if (IS_DEMO_MODE) {
      await demoTasksApi.update(id, payload);
      return {};
    }
    if (!navigator.onLine) {
      queueOfflineMutation({
        method: 'PUT',
        url: `/api/tasks/${id}`,
        body: apiBody,
        label: `Update "${payload.title}"`,
      });
      return { offline: true };
    }
    await request<{ message: string }>(`/api/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(apiBody),
    });
    return {};
  },
  remove: async (id: number, title?: string): Promise<{ offline?: boolean }> => {
    if (IS_DEMO_MODE) {
      await demoTasksApi.remove(id);
      return {};
    }
    if (!navigator.onLine) {
      queueOfflineMutation({
        method: 'DELETE',
        url: `/api/tasks/${id}`,
        label: `Delete "${title ?? `Task #${id}`}"`,
      });
      return { offline: true };
    }
    await request<{ message: string }>(`/api/tasks/${id}`, { method: 'DELETE' });
    return {};
  },
};

export const stepsApi = {
  listByTask: (taskId: number) =>
    IS_DEMO_MODE
      ? demoStepsApi.listByTask(taskId)
      : request<TaskStep[]>(`/api/steps/task/${taskId}`),
  create: (formData: FormData) =>
    IS_DEMO_MODE
      ? demoStepsApi.create(formData)
      : request<{ id: number; step_number: number; image_path: string | null }>('/api/steps', {
          method: 'POST',
          body: formData,
        }),
  update: (id: number, formData: FormData) =>
    IS_DEMO_MODE
      ? demoStepsApi.update(id, formData)
      : request<{ message: string; image_path: string | null }>(`/api/steps/${id}`, {
          method: 'PUT',
          body: formData,
        }),
  remove: (id: number) =>
    IS_DEMO_MODE
      ? demoStepsApi.remove(id)
      : request<{ message: string }>(`/api/steps/${id}`, { method: 'DELETE' }),
};

export const creatorsApi = {
  list: async (): Promise<Creator[]> => {
    if (IS_DEMO_MODE) {
      return demoCreatorsApi.list();
    }
    try {
      const rows = await request<Creator[]>('/api/creators');
      cacheStorage.setCreators(rows);
      return rows;
    } catch (err) {
      if (!navigator.onLine) {
        return cacheStorage.getCreators();
      }
      throw err;
    }
  },
  create: (payload: CreatorPayload) =>
    IS_DEMO_MODE
      ? demoCreatorsApi.create(payload)
      : request<{ id: number }>('/api/creators', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
  update: (id: number, payload: CreatorPayload) =>
    IS_DEMO_MODE
      ? demoCreatorsApi.update(id, payload)
      : request<{ message: string }>(`/api/creators/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        }),
  remove: (id: number) =>
    IS_DEMO_MODE
      ? demoCreatorsApi.remove(id)
      : request<{ message: string }>(`/api/creators/${id}`, { method: 'DELETE' }),
};

async function downloadPdf(url: string, fallbackName: string): Promise<string> {
  const token = authStorage.getToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new ApiError('Failed to generate SOP PDF', res.status);
  }
  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = (match && match[1]) || fallbackName;
  triggerFileDownload(blob, filename);
  return filename;
}

export const pdfApi = {
  downloadTaskSop: (taskId: number) =>
    IS_DEMO_MODE
      ? demoPdfApi.downloadTaskSop(taskId)
      : downloadPdf(`/api/pdf/task/${encodeURIComponent(taskId)}`, `Task_${taskId}_SOP.pdf`),
  downloadAllSop: (filters?: { search?: string; status?: string; priority?: string; ids?: number[] }) => {
    if (IS_DEMO_MODE) {
      return demoPdfApi.downloadAllSop(filters);
    }
    const params = new URLSearchParams();
    if (filters?.ids?.length) params.set('ids', filters.ids.join(','));
    if (filters?.search) params.set('search', filters.search);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.priority) params.set('priority', filters.priority);
    const qs = params.toString();
    const fallback = filters?.ids?.length
      ? 'RoboTask_Hub_Selected_Tasks_SOP.pdf'
      : 'RoboTask_Hub_All_Tasks_SOP.pdf';
    return downloadPdf(`/api/pdf/all${qs ? `?${qs}` : ''}`, fallback);
  },
};
