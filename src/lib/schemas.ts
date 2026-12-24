import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = loginSchema.extend({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
});

export const taskSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().optional(),
  creator_id: z.number().int().positive('Please select a creator'),
  category_id: z.number().int().positive().nullable(),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  status: z.enum(['draft', 'published', 'archived']),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  estimated_minutes: z.number().int().min(0).max(10000),
  tags: z.string().trim().max(255).optional(),
  dueDate: z.string().optional(),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']).optional(),
  reminderAt: z.string().optional(),
});

export const creatorSchema = z.object({
  name: z.string().trim().min(2, 'Creator name must be at least 2 characters'),
  email: z
    .string()
    .trim()
    .email('Invalid email address')
    .or(z.literal(''))
    .optional(),
  bio: z.string().trim().optional(),
  status: z.enum(['active', 'inactive']),
});

export const stepSchema = z.object({
  task_id: z.number().int().positive('Please select a task'),
  step_number: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(3, 'Step title must be at least 3 characters'),
  instruction: z.string().trim().min(5, 'Instruction must be at least 5 characters'),
  estimated_minutes: z.number().int().min(0).max(5000),
  image_caption: z.string().trim().optional(),
});
