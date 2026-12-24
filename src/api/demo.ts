import { CATEGORIES, triggerFileDownload } from '@/lib/utils';
import type {
  CategoryBreakdown,
  Creator,
  CreatorPayload,
  DashboardStats,
  PriorityBreakdown,
  RecentTask,
  Task,
  TaskPayload,
  TaskPriority,
  TaskStep,
  User,
} from '@/lib/types';

const DEMO_DB_KEY = 'rth_demo_db_v1';

interface DemoUserRecord extends User {
  password: string;
}

interface DemoDatabase {
  users: DemoUserRecord[];
  creators: Creator[];
  tasks: Task[];
  steps: TaskStep[];
  nextIds: {
    user: number;
    creator: number;
    task: number;
    step: number;
  };
}

function nowSql(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function createSeedDb(): DemoDatabase {
  const created = nowSql();
  return {
    users: [
      {
        id: 1,
        name: 'Demo Admin',
        email: 'admin@robo.com',
        role: 'superadmin',
        password: 'Admin@123',
      },
    ],
    creators: [
      {
        id: 1,
        name: 'Aarav Patel',
        email: 'aarav@robotask.demo',
        bio: 'Robotics systems engineer specializing in 6-axis calibration and safety.',
        status: 'active',
        created_at: created,
      },
      {
        id: 2,
        name: 'Maya Chen',
        email: 'maya@robotask.demo',
        bio: 'Automation lead focused on vision inspection and PLC integration.',
        status: 'active',
        created_at: created,
      },
    ],
    tasks: [
      {
        id: 1,
        title: 'Calibrate 6-Axis Robotic Arm',
        description:
          'Verify zero-point encoders, check joint backlash, and run a low-speed pick-and-place validation cycle before shifting to production.',
        category_id: 2,
        creator_id: 1,
        priority: 'high',
        status: 'published',
        difficulty: 'advanced',
        estimated_minutes: 45,
        tags: 'robotics, calibration, safety',
        created_at: created,
        updated_at: created,
      },
      {
        id: 2,
        title: 'Automated Vision Quality Check',
        description:
          'Configure camera lighting exposure and validate pass/fail detection thresholds on the conveyor line.',
        category_id: 3,
        creator_id: 2,
        priority: 'medium',
        status: 'published',
        difficulty: 'intermediate',
        estimated_minutes: 30,
        tags: 'ai, vision, qa',
        created_at: created,
        updated_at: created,
      },
      {
        id: 3,
        title: 'Weekly E-Stop & Guard Inspection',
        description:
          'Test emergency stop loops, light curtains, and safety interlock doors across Cell A and Cell B.',
        category_id: 5,
        creator_id: 1,
        priority: 'critical',
        status: 'draft',
        difficulty: 'beginner',
        estimated_minutes: 20,
        tags: 'safety, inspection, checklist',
        created_at: created,
        updated_at: created,
      },
    ],
    steps: [
      {
        id: 1,
        task_id: 1,
        step_number: 1,
        title: 'Power on 24V Bus & Verify E-Stop',
        instruction:
          'Switch on the main control cabinet breaker, release the teach pendant E-stop, and confirm the safety status LED turns solid green.',
        estimated_minutes: 5,
        image_path: null,
        image_caption: null,
        created_at: created,
      },
      {
        id: 2,
        task_id: 1,
        step_number: 2,
        title: 'Jog Joints to Reference Marks',
        instruction:
          'Set speed override to 10%. Jog joints J1–J6 until each mechanical witness mark aligns within ±0.5 mm.',
        estimated_minutes: 15,
        image_path: null,
        image_caption: null,
        created_at: created,
      },
      {
        id: 3,
        task_id: 1,
        step_number: 3,
        title: 'Run Calibration Validation Cycle',
        instruction:
          'Execute the built-in test program for 3 full cycles and log repeatability variance in the maintenance sheet.',
        estimated_minutes: 25,
        image_path: null,
        image_caption: null,
        created_at: created,
      },
      {
        id: 4,
        task_id: 2,
        step_number: 1,
        title: 'Inspect Ring Light & Lens Cleanliness',
        instruction:
          'Wipe the camera lens with a microfiber cloth and confirm LED ring intensity is locked at 75%.',
        estimated_minutes: 10,
        image_path: null,
        image_caption: null,
        created_at: created,
      },
      {
        id: 5,
        task_id: 2,
        step_number: 2,
        title: 'Verify Pass/Fail Thresholds',
        instruction:
          'Feed 5 known-good parts and 2 marked defect samples to confirm 100% rejection accuracy.',
        estimated_minutes: 20,
        image_path: null,
        image_caption: null,
        created_at: created,
      },
    ],
    nextIds: {
      user: 2,
      creator: 3,
      task: 4,
      step: 6,
    },
  };
}

function loadDb(): DemoDatabase {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      return JSON.parse(raw) as DemoDatabase;
    }
  } catch {
    // ignore storage errors and reseed
  }
  const seeded = createSeedDb();
  saveDb(seeded);
  return seeded;
}

function saveDb(db: DemoDatabase): void {
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
  } catch {
    throw new Error('Browser storage is full. Try using a smaller image.');
  }
}

function enrichTask(db: DemoDatabase, task: Task): Task {
  const creator = db.creators.find((c) => c.id === task.creator_id);
  const category = CATEGORIES.find((cat) => cat.id === task.category_id);
  const step_count = db.steps.filter((s) => s.task_id === task.id).length;
  return {
    ...task,
    creator_name: creator?.name ?? 'Unassigned',
    category_name: category?.name ?? null,
    category_color: category?.color ?? null,
    step_count,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSopHtml(title: string, tasks: Task[], db: DemoDatabase): string {
  const sections = tasks
    .map((task, idx) => {
      const enriched = enrichTask(db, task);
      const steps = db.steps
        .filter((s) => s.task_id === task.id)
        .sort((a, b) => a.step_number - b.step_number);
      const stepItems = steps.length
        ? steps
            .map(
              (s) => `
          <div style="margin:12px 0;padding:12px;border:1px solid #d1d5db;border-radius:8px;">
            <strong>Step ${s.step_number}: ${escapeHtml(s.title)}</strong>
            ${s.estimated_minutes ? `<span style="color:#6b7280;font-size:12px;"> (${s.estimated_minutes} min)</span>` : ''}
            <p style="margin:6px 0;white-space:pre-line;color:#374151;">${escapeHtml(s.instruction)}</p>
            ${
              s.image_path
                ? `<div style="margin-top:8px;"><img src="${s.image_path}" alt="${escapeHtml(s.image_caption || s.title)}" style="max-width:360px;border-radius:6px;" />${s.image_caption ? `<div style="font-size:12px;color:#6b7280;font-style:italic;">${escapeHtml(s.image_caption)}</div>` : ''}</div>`
                : ''
            }
          </div>`
            )
            .join('')
        : '<p style="color:#6b7280;font-style:italic;">No steps defined for this task yet.</p>';

      return `
        <section style="margin-bottom:28px;page-break-inside:avoid;">
          <h2 style="margin:0 0 6px;color:#1557b0;">${idx + 1}. ${escapeHtml(enriched.title)}</h2>
          <p style="margin:0 0 8px;font-size:13px;color:#4b5563;">
            Category: ${escapeHtml(enriched.category_name || 'Uncategorized')} |
            Creator: ${escapeHtml(enriched.creator_name || '—')} |
            Priority: ${escapeHtml(enriched.priority.toUpperCase())} |
            Status: ${escapeHtml(enriched.status.toUpperCase())}
          </p>
          ${enriched.description ? `<p style="margin:0 0 10px;color:#1f2937;">${escapeHtml(enriched.description)}</p>` : ''}
          ${stepItems}
        </section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;max-width:860px;margin:32px auto;padding:0 20px;color:#1f2937;">
  <h1 style="margin:0 0 4px;color:#1a73e8;">${escapeHtml(title)}</h1>
  <p style="margin:0 0 24px;color:#6b7280;font-size:13px;">Generated from RoboTask Hub Live Demo on ${escapeHtml(new Date().toLocaleString())}</p>
  ${sections || '<p>No tasks selected.</p>'}
</body>
</html>`;
}

export const demoAuthApi = {
  login: async (email: string, password: string): Promise<{ token: string; user: User }> => {
    const db = loadDb();
    const normalized = email.trim().toLowerCase();
    const existing = db.users.find((u) => u.email.toLowerCase() === normalized);
    if (existing) {
      if (existing.password !== password) {
        throw new Error('Invalid password for demo account. Try Admin@123 for admin@robo.com.');
      }
      const { password: _ignored, ...safeUser } = existing;
      return { token: `demo-token-${safeUser.id}`, user: safeUser };
    }
    throw new Error('Account not found in demo. Use admin@robo.com / Admin@123 or register a new account.');
  },
  register: async (name: string, email: string, password: string): Promise<{ id: number; message: string }> => {
    const db = loadDb();
    const normalized = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error('Email already registered in demo.');
    }
    const id = db.nextIds.user++;
    db.users.push({ id, name: name.trim(), email: normalized, role: 'admin', password });
    saveDb(db);
    return { id, message: 'Demo admin registered.' };
  },
  seedDefaultAdmin: async (): Promise<{ message: string }> => {
    const db = loadDb();
    if (!db.users.some((u) => u.email.toLowerCase() === 'admin@robo.com')) {
      db.users.push({
        id: db.nextIds.user++,
        name: 'Demo Admin',
        email: 'admin@robo.com',
        role: 'superadmin',
        password: 'Admin@123',
      });
      saveDb(db);
    }
    return { message: 'Demo admin ready: admin@robo.com / Admin@123' };
  },
};

export const demoDashboardApi = {
  getStats: async (): Promise<DashboardStats> => {
    const db = loadDb();
    return {
      total_tasks: db.tasks.length,
      total_creators: db.creators.length,
      total_steps: db.steps.length,
      published: db.tasks.filter((t) => t.status === 'published').length,
      drafts: db.tasks.filter((t) => t.status === 'draft').length,
    };
  },
  getByCategory: async (): Promise<CategoryBreakdown[]> => {
    const db = loadDb();
    return CATEGORIES.map((cat) => ({
      name: cat.name,
      color: cat.color,
      count: db.tasks.filter((t) => t.category_id === cat.id).length,
    })).sort((a, b) => b.count - a.count);
  },
  getByPriority: async (): Promise<PriorityBreakdown[]> => {
    const db = loadDb();
    const priorities: TaskPriority[] = ['low', 'medium', 'high', 'critical'];
    return priorities
      .map((priority) => ({
        priority,
        count: db.tasks.filter((t) => t.priority === priority).length,
      }))
      .filter((item) => item.count > 0);
  },
  getRecentTasks: async (): Promise<RecentTask[]> => {
    const db = loadDb();
    return [...db.tasks]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 8)
      .map((t) => {
        const enriched = enrichTask(db, t);
        return {
          id: enriched.id,
          title: enriched.title,
          status: enriched.status,
          priority: enriched.priority,
          created_at: enriched.created_at,
          creator_name: enriched.creator_name ?? 'Unassigned',
        };
      });
  },
};

export const demoTasksApi = {
  list: async (filters?: { search?: string; status?: string; priority?: string }): Promise<Task[]> => {
    const db = loadDb();
    let rows = db.tasks.map((t) => enrichTask(db, t));
    if (filters?.status) rows = rows.filter((t) => t.status === filters.status);
    if (filters?.priority) rows = rows.filter((t) => t.priority === filters.priority);
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      rows = rows.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description ?? '').toLowerCase().includes(q) ||
          (t.tags ?? '').toLowerCase().includes(q)
      );
    }
    return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  get: async (id: number): Promise<Task> => {
    const db = loadDb();
    const found = db.tasks.find((t) => t.id === id);
    if (!found) throw new Error('Task not found.');
    const steps = db.steps
      .filter((s) => s.task_id === id)
      .sort((a, b) => a.step_number - b.step_number);
    return { ...enrichTask(db, found), steps };
  },
  create: async (payload: TaskPayload): Promise<{ id: number }> => {
    const db = loadDb();
    const id = db.nextIds.task++;
    const ts = nowSql();
    db.tasks.push({
      id,
      title: payload.title,
      description: payload.description || null,
      category_id: payload.category_id ?? null,
      creator_id: payload.creator_id,
      priority: payload.priority,
      status: payload.status,
      difficulty: payload.difficulty,
      estimated_minutes: payload.estimated_minutes || 0,
      tags: payload.tags || null,
      created_at: ts,
      updated_at: ts,
      dueDate: payload.dueDate,
      recurrence: payload.recurrence,
      reminderAt: payload.reminderAt,
    });
    saveDb(db);
    return { id };
  },
  update: async (id: number, payload: TaskPayload): Promise<void> => {
    const db = loadDb();
    const idx = db.tasks.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error('Task not found.');
    db.tasks[idx] = {
      ...db.tasks[idx],
      title: payload.title,
      description: payload.description || null,
      category_id: payload.category_id ?? null,
      creator_id: payload.creator_id,
      priority: payload.priority,
      status: payload.status,
      difficulty: payload.difficulty,
      estimated_minutes: payload.estimated_minutes || 0,
      tags: payload.tags || null,
      updated_at: nowSql(),
      dueDate: payload.dueDate,
      recurrence: payload.recurrence,
      reminderAt: payload.reminderAt,
    };
    saveDb(db);
  },
  remove: async (id: number): Promise<void> => {
    const db = loadDb();
    db.tasks = db.tasks.filter((t) => t.id !== id);
    db.steps = db.steps.filter((s) => s.task_id !== id);
    saveDb(db);
  },
};

export const demoStepsApi = {
  listByTask: async (taskId: number): Promise<TaskStep[]> => {
    const db = loadDb();
    return db.steps
      .filter((s) => s.task_id === taskId)
      .sort((a, b) => a.step_number - b.step_number);
  },
  create: async (formData: FormData): Promise<{ id: number; step_number: number; image_path: string | null }> => {
    const db = loadDb();
    const taskId = Number(formData.get('task_id'));
    const rawNum = formData.get('step_number');
    const existingNums = db.steps.filter((s) => s.task_id === taskId).map((s) => s.step_number);
    const stepNumber = rawNum ? Number(rawNum) : Math.max(0, ...existingNums) + 1;

    if (existingNums.includes(stepNumber)) {
      throw new Error('Step number exists.');
    }

    const file = formData.get('image');
    const imagePath = file instanceof File && file.size > 0 ? await readFileAsDataUrl(file) : null;

    const id = db.nextIds.step++;
    db.steps.push({
      id,
      task_id: taskId,
      step_number: stepNumber,
      title: String(formData.get('title') ?? ''),
      instruction: String(formData.get('instruction') ?? ''),
      estimated_minutes: Number(formData.get('estimated_minutes') ?? 0),
      image_path: imagePath,
      image_caption: formData.get('image_caption') ? String(formData.get('image_caption')) : null,
      created_at: nowSql(),
    });
    saveDb(db);
    return { id, step_number: stepNumber, image_path: imagePath };
  },
  update: async (id: number, formData: FormData): Promise<{ message: string; image_path: string | null }> => {
    const db = loadDb();
    const idx = db.steps.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Step not found.');
    const existing = db.steps[idx];

    const stepNumber = Number(formData.get('step_number') ?? existing.step_number);
    const duplicate = db.steps.some(
      (s) => s.task_id === existing.task_id && s.id !== id && s.step_number === stepNumber
    );
    if (duplicate) {
      throw new Error('Step number exists.');
    }

    const file = formData.get('image');
    const removeImage = formData.get('remove_image') === 'true';
    let nextImagePath = existing.image_path ?? null;

    if (file instanceof File && file.size > 0) {
      nextImagePath = await readFileAsDataUrl(file);
    } else if (removeImage) {
      nextImagePath = null;
    }

    db.steps[idx] = {
      ...existing,
      step_number: stepNumber,
      title: String(formData.get('title') ?? existing.title),
      instruction: String(formData.get('instruction') ?? existing.instruction),
      estimated_minutes: Number(formData.get('estimated_minutes') ?? existing.estimated_minutes),
      image_path: nextImagePath,
      image_caption: formData.get('image_caption') ? String(formData.get('image_caption')) : null,
    };
    saveDb(db);
    return { message: 'Updated', image_path: nextImagePath };
  },
  remove: async (id: number): Promise<{ message: string }> => {
    const db = loadDb();
    db.steps = db.steps.filter((s) => s.id !== id);
    saveDb(db);
    return { message: 'Deleted' };
  },
};

export const demoCreatorsApi = {
  list: async (): Promise<Creator[]> => {
    const db = loadDb();
    return db.creators
      .map((c) => ({
        ...c,
        task_count: db.tasks.filter((t) => t.creator_id === c.id).length,
      }))
      .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
  },
  create: async (payload: CreatorPayload): Promise<{ id: number }> => {
    const db = loadDb();
    const id = db.nextIds.creator++;
    db.creators.push({
      id,
      name: payload.name,
      email: payload.email || null,
      bio: payload.bio || null,
      status: payload.status || 'active',
      created_at: nowSql(),
    });
    saveDb(db);
    return { id };
  },
  update: async (id: number, payload: CreatorPayload): Promise<{ message: string }> => {
    const db = loadDb();
    const idx = db.creators.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Creator not found.');
    db.creators[idx] = {
      ...db.creators[idx],
      name: payload.name,
      email: payload.email || null,
      bio: payload.bio || null,
      status: payload.status || 'active',
    };
    saveDb(db);
    return { message: 'Updated' };
  },
  remove: async (id: number): Promise<{ message: string }> => {
    const db = loadDb();
    db.creators = db.creators.filter((c) => c.id !== id);
    db.tasks = db.tasks.filter((t) => t.creator_id !== id);
    saveDb(db);
    return { message: 'Deleted' };
  },
};

export const demoPdfApi = {
  downloadTaskSop: async (taskId: number): Promise<string> => {
    const db = loadDb();
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task) throw new Error('Task not found.');
    const safeName = task.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const filename = `${safeName}_SOP.html`;
    const html = buildSopHtml(`RoboTask Hub — ${task.title}`, [task], db);
    triggerFileDownload(new Blob([html], { type: 'text/html' }), filename);
    return filename;
  },
  downloadAllSop: async (filters?: {
    search?: string;
    status?: string;
    priority?: string;
    ids?: number[];
  }): Promise<string> => {
    const db = loadDb();
    let list = [...db.tasks];
    if (filters?.ids?.length) {
      const idSet = new Set(filters.ids);
      list = list.filter((t) => idSet.has(t.id));
    }
    if (filters?.status) list = list.filter((t) => t.status === filters.status);
    if (filters?.priority) list = list.filter((t) => t.priority === filters.priority);
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description ?? '').toLowerCase().includes(q) ||
          (t.tags ?? '').toLowerCase().includes(q)
      );
    }
    const filename = filters?.ids?.length
      ? 'RoboTask_Hub_Selected_Tasks_SOP.html'
      : 'RoboTask_Hub_All_Tasks_SOP.html';
    const html = buildSopHtml('RoboTask Hub — All Tasks SOP', list, db);
    triggerFileDownload(new Blob([html], { type: 'text/html' }), filename);
    return filename;
  },
};
