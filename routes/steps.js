const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `step-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB limit
  fileFilter: (req, file, cb) => {
    const allowed = /\.(jpg|jpeg|png|webp)$/i;
    if (!allowed.test(file.originalname)) {
      return cb(new Error('Invalid file type. Only JPG, PNG, WEBP are allowed.'));
    }
    cb(null, true);
  }
});

function removeUploadFile(imagePath) {
  if (!imagePath || !imagePath.startsWith('/uploads/')) return;
  const filename = path.basename(imagePath);
  const fullPath = path.join(uploadsDir, filename);
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
}

const pool = require('../config/db');
const { validateStep } = require('../middleware/validate');
const { authRequired } = require('./_auth');
const router = express.Router();

// Get steps for a task
router.get('/task/:taskId', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM task_steps WHERE task_id = ? ORDER BY step_number',
      [req.params.taskId]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Create a new step (image optional)
router.post('/', authRequired, upload.single('image'), async (req, res, next) => {
  try {
    const e = validateStep(req.body);
    if (e.length) return res.status(400).json({ errors: e });

    const { task_id, step_number, title, instruction, estimated_minutes, image_caption } = req.body;
    let num = step_number;
    if (!num) {
      const [r] = await pool.query(
        'SELECT COALESCE(MAX(step_number),0)+1 AS next FROM task_steps WHERE task_id = ?',
        [task_id]
      );
      num = r[0].next;
    }

    const image_path = req.file ? `/uploads/${req.file.filename}` : null;

    const [r] = await pool.query(
      `INSERT INTO task_steps (task_id, step_number, title, instruction, estimated_minutes, image_path, image_caption)
       VALUES (?,?,?,?,?,?,?)`,
      [task_id, num, title, instruction, estimated_minutes || 0, image_path, image_caption || null]
    );
    res.status(201).json({ id: r.insertId, step_number: num, image_path });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Step number exists.' });
    next(err);
  }
});

// Update a step (supports optional image replace/remove)
router.put('/:id', authRequired, upload.single('image'), async (req, res, next) => {
  try {
    const e = validateStep(req.body);
    if (e.length) {
      if (req.file) removeUploadFile(`/uploads/${req.file.filename}`);
      return res.status(400).json({ errors: e });
    }

    const [[existing]] = await pool.query(
      'SELECT image_path FROM task_steps WHERE id = ?',
      [req.params.id]
    );
    if (!existing) {
      if (req.file) removeUploadFile(`/uploads/${req.file.filename}`);
      return res.status(404).json({ error: 'Step not found.' });
    }

    const { step_number, title, instruction, estimated_minutes, image_caption, remove_image } = req.body;
    let nextImagePath = existing.image_path;

    if (req.file) {
      nextImagePath = `/uploads/${req.file.filename}`;
      if (existing.image_path) removeUploadFile(existing.image_path);
    } else if (remove_image === 'true') {
      nextImagePath = null;
      if (existing.image_path) removeUploadFile(existing.image_path);
    }

    await pool.query(
      `UPDATE task_steps SET step_number=?, title=?, instruction=?, estimated_minutes=?, image_path=?, image_caption=? WHERE id=?`,
      [step_number, title, instruction, estimated_minutes || 0, nextImagePath, image_caption || null, req.params.id]
    );
    res.json({ message: 'Updated', image_path: nextImagePath });
  } catch (err) {
    if (req.file) removeUploadFile(`/uploads/${req.file.filename}`);
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Step number exists.' });
    next(err);
  }
});

// Delete a step
router.delete('/:id', authRequired, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM task_steps WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
