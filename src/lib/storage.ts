import type { Creator, OfflineMutation, Task, TaskExtraMeta, TaskPayload, User } from './types';

const KEYS = {
  TOKEN: 'rth_token',
  USER: 'rth_user',
  THEME: 'rth_theme',
  TASKS_CACHE: 'rth_cache_tasks',
  CREATORS_CACHE: 'rth_cache_creators',
  OFFLINE_QUEUE: 'rth_offline_queue',
  TASK_EXTRAS: 'rth_task_extras',
  TASK_DRAFT: 'rth_task_draft',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues safely
  }
}

export const authStorage = {
  getToken: (): string | null => localStorage.getItem(KEYS.TOKEN),
  getUser: (): User | null => readJson<User | null>(KEYS.USER, null),
  setSession: (token: string, user: User): void => {
    localStorage.setItem(KEYS.TOKEN, token);
    writeJson(KEYS.USER, user);
  },
  clearSession: (): void => {
    localStorage.removeItem(KEYS.TOKEN);
    localStorage.removeItem(KEYS.USER);
  },
};

export const cacheStorage = {
  getTasks: (): Task[] => readJson<Task[]>(KEYS.TASKS_CACHE, []),
  setTasks: (tasks: Task[]): void => writeJson(KEYS.TASKS_CACHE, tasks),
  getCreators: (): Creator[] => readJson<Creator[]>(KEYS.CREATORS_CACHE, []),
  setCreators: (creators: Creator[]): void => writeJson(KEYS.CREATORS_CACHE, creators),
};

export const offlineQueueStorage = {
  getAll: (): OfflineMutation[] => readJson<OfflineMutation[]>(KEYS.OFFLINE_QUEUE, []),
  push: (item: OfflineMutation): OfflineMutation[] => {
    const next = [...offlineQueueStorage.getAll(), item];
    writeJson(KEYS.OFFLINE_QUEUE, next);
    return next;
  },
  setAll: (items: OfflineMutation[]): void => writeJson(KEYS.OFFLINE_QUEUE, items),
  clear: (): void => localStorage.removeItem(KEYS.OFFLINE_QUEUE),
};

export const taskExtrasStorage = {
  getMap: (): Record<number, TaskExtraMeta> =>
    readJson<Record<number, TaskExtraMeta>>(KEYS.TASK_EXTRAS, {}),
  getForTask: (taskId: number): TaskExtraMeta => {
    const map = taskExtrasStorage.getMap();
    return map[taskId] ?? {};
  },
  setForTask: (taskId: number, patch: Partial<TaskExtraMeta>): TaskExtraMeta => {
    const map = taskExtrasStorage.getMap();
    const updated: TaskExtraMeta = { ...(map[taskId] ?? {}), ...patch };
    map[taskId] = updated;
    writeJson(KEYS.TASK_EXTRAS, map);
    return updated;
  },
  appendActivity: (taskId: number, entry: string): void => {
    const current = taskExtrasStorage.getForTask(taskId);
    const next = [`${new Date().toLocaleString()}: ${entry}`, ...(current.activity ?? [])].slice(
      0,
      25
    );
    taskExtrasStorage.setForTask(taskId, { activity: next });
  },
  appendComment: (taskId: number, author: string, text: string): TaskExtraMeta => {
    const current = taskExtrasStorage.getForTask(taskId);
    const comment = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author,
      text,
      createdAt: new Date().toISOString(),
    };
    const updated = taskExtrasStorage.setForTask(taskId, {
      comments: [comment, ...(current.comments ?? [])],
    });
    taskExtrasStorage.appendActivity(taskId, `${author} commented`);
    return updated;
  },
};

export const draftStorage = {
  getTaskDraft: (): Partial<TaskPayload> | null =>
    readJson<Partial<TaskPayload> | null>(KEYS.TASK_DRAFT, null),
  setTaskDraft: (draft: Partial<TaskPayload>): void => writeJson(KEYS.TASK_DRAFT, draft),
  clearTaskDraft: (): void => localStorage.removeItem(KEYS.TASK_DRAFT),
};

export const themeStorage = {
  get: (): 'dark' | 'light' => {
    const stored = localStorage.getItem(KEYS.THEME);
    if (stored === 'light' || stored === 'dark') return stored;
    return 'dark';
  },
  set: (theme: 'dark' | 'light'): void => {
    localStorage.setItem(KEYS.THEME, theme);
  },
};
