import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { EmptyState } from '@/components/ui/EmptyState';
import { taskSchema } from '@/lib/schemas';
import { draftStorage, offlineQueueStorage } from '@/lib/storage';
import { parseImportedTasksJson } from '@/lib/utils';

describe('RoboTask Hub Frontend Core', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('validates task payloads with Zod', () => {
    const valid = taskSchema.safeParse({
      title: 'Calibrate LiDAR',
      creator_id: 1,
      category_id: 2,
      priority: 'high',
      status: 'published',
      difficulty: 'intermediate',
      estimated_minutes: 20,
      tags: 'lidar, safety',
    });
    expect(valid.success).toBe(true);

    const invalid = taskSchema.safeParse({
      title: 'Hi',
      creator_id: 0,
      category_id: null,
      priority: 'high',
      status: 'draft',
      difficulty: 'beginner',
      estimated_minutes: 0,
    });
    expect(invalid.success).toBe(false);
  });

  it('persists and clears auto-saved task drafts', () => {
    draftStorage.setTaskDraft({ title: 'Arm Home Check', priority: 'critical' });
    expect(draftStorage.getTaskDraft()?.title).toBe('Arm Home Check');
    draftStorage.clearTaskDraft();
    expect(draftStorage.getTaskDraft()).toBeNull();
  });

  it('queues offline mutations cleanly', () => {
    offlineQueueStorage.push({
      id: '1',
      method: 'POST',
      url: '/api/tasks',
      body: { title: 'Offline Task' },
      createdAt: new Date().toISOString(),
      label: 'Create Offline Task',
    });
    expect(offlineQueueStorage.getAll()).toHaveLength(1);
    offlineQueueStorage.clear();
    expect(offlineQueueStorage.getAll()).toHaveLength(0);
  });

  it('parses imported task JSON arrays with fallback creator', () => {
    const parsed = parseImportedTasksJson(
      JSON.stringify([{ title: 'Sensor Check', priority: 'critical', status: 'published' }]),
      42
    );
    expect(parsed[0].creator_id).toBe(42);
    expect(parsed[0].priority).toBe('critical');
  });

  it('renders EmptyState title and description', () => {
    render(
      <EmptyState
        title="No matching tasks"
        description="Create your first task to start."
      />
    );
    expect(screen.getByText('No matching tasks')).toBeInTheDocument();
    expect(screen.getByText('Create your first task to start.')).toBeInTheDocument();
  });
});
