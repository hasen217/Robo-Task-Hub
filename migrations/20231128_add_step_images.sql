-- Migration: add image fields to task_steps
-- Run this file against your RoboTask Hub database.
ALTER TABLE task_steps
  ADD COLUMN image_path VARCHAR(255) NULL COMMENT 'Relative path to uploaded image',
  ADD COLUMN image_caption VARCHAR(255) NULL COMMENT 'Optional caption for the image';
