export type UserRole = 'admin' | 'superadmin' | 'member';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type TaskStatus = 'draft' | 'published' | 'archived';
export type TaskDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type RecurrenceRule = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Category {
  id: number;
  name: string;
  color: string;
}

export interface Creator {
  id: number;
  name: string;
  email?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  status: 'active' | 'inactive';
  task_count?: number;
  created_at?: string;
}

export interface TaskStep {
  id: number;
  task_id: number;
  step_number: number;
  title: string;
  instruction: string;
  estimated_minutes: number;
  image_path?: string | null;
  image_caption?: string | null;
  created_at?: string;
}

export interface TaskComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface TaskExtraMeta {
  dueDate?: string;
  recurrence?: RecurrenceRule;
  reminderAt?: string;
  comments?: TaskComment[];
  activity?: string[];
}

export interface Task {
  id: number;
  title: string;
  description?: string | null;
  category_id?: number | null;
  category_name?: string | null;
  category_color?: string | null;
  creator_id: number;
  creator_name?: string;
  priority: TaskPriority;
  status: TaskStatus;
  difficulty: TaskDifficulty;
  estimated_minutes: number;
  tags?: string | null;
  step_count?: number;
  steps?: TaskStep[];
  created_at: string;
  updated_at?: string;
  // Client-enriched future-ready fields
  dueDate?: string;
  recurrence?: RecurrenceRule;
  reminderAt?: string;
}

export interface TaskPayload {
  title: string;
  description?: string;
  category_id: number | null;
  creator_id: number;
  priority: TaskPriority;
  status: TaskStatus;
  difficulty: TaskDifficulty;
  estimated_minutes: number;
  tags?: string;
  dueDate?: string;
  recurrence?: RecurrenceRule;
  reminderAt?: string;
}

export interface CreatorPayload {
  name: string;
  email?: string;
  bio?: string;
  status: 'active' | 'inactive';
}

export interface DashboardStats {
  total_tasks: number;
  total_creators: number;
  total_steps: number;
  published: number;
  drafts: number;
}

export interface CategoryBreakdown {
  name: string;
  color: string;
  count: number;
}

export interface PriorityBreakdown {
  priority: TaskPriority;
  count: number;
}

export interface RecentTask {
  id: number;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  created_at: string;
  creator_name: string;
}

export interface OfflineMutation {
  id: string;
  method: 'POST' | 'PUT' | 'DELETE';
  url: string;
  body?: unknown;
  createdAt: string;
  label: string;
}

export type AppView = 'dashboard' | 'tasks' | 'calendar' | 'steps' | 'creators' | 'settings';
