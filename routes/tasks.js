const express = require('express');
const pool = require('../config/db');
const { validateTask } = require('../middleware/validate');
const { authRequired } = require('./_auth');
const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { search, status, priority, category_id, creator_id } = req.query;
    let sql = "SELECT t.*, c.name AS creator_name, cat.name AS category_name, cat.color AS category_color, (SELECT COUNT(*) FROM task_steps s WHERE s.task_id = t.id) AS step_count FROM tasks t JOIN creators c ON c.id = t.creator_id LEFT JOIN categories cat ON cat.id = t.category_id WHERE 1=1";
    const p = [];
    if (search) { sql += ' AND (t.title LIKE ? OR t.description LIKE ?)'; p.push('%' + search + '%', '%' + search + '%'); }
    if (status) { sql += ' AND t.status = ?'; p.push(status); }
    if (priority) { sql += ' AND t.priority = ?'; p.push(priority); }
    if (category_id) { sql += ' AND t.category_id = ?'; p.push(category_id); }
    if (creator_id) { sql += ' AND t.creator_id = ?'; p.push(creator_id); }
    sql += ' ORDER BY t.created_at DESC';
    const [rows] = await pool.query(sql, p);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const [ts] = await pool.query("SELECT t.*, c.name AS creator_name, cat.name AS category_name, cat.color AS category_color FROM tasks t JOIN creators c ON c.id = t.creator_id LEFT JOIN categories cat ON cat.id = t.category_id WHERE t.id = ?", [req.params.id]);
    if (!ts.length) return res.status(404).json({ error: 'Task not found.' });
    const [steps] = await pool.query('SELECT * FROM task_steps WHERE task_id = ? ORDER BY step_number ASC', [req.params.id]);
    res.json({ ...ts[0], steps });
  } catch (err) {
    next(err);
  }
});

router.post('/', authRequired, async (req, res, next) => {
  try {
    const e = validateTask(req.body);
    if (e.length) return res.status(400).json({ errors: e });
    const { title, description, category_id, creator_id, priority, status, difficulty, estimated_minutes, tags } = req.body;
    const [r] = await pool.query('INSERT INTO tasks (title, description, category_id, creator_id, priority, status, difficulty, estimated_minutes, tags) VALUES (?,?,?,?,?,?,?,?,?)', [title, description || null, category_id || null, creator_id, priority || 'medium', status || 'draft', difficulty || 'beginner', estimated_minutes || 0, tags || null]);
    res.status(201).json({ id: r.insertId });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authRequired, async (req, res, next) => {
  try {
    const e = validateTask(req.body);
    if (e.length) return res.status(400).json({ errors: e });
    const { title, description, category_id, creator_id, priority, status, difficulty, estimated_minutes, tags } = req.body;
    await pool.query('UPDATE tasks SET title=?, description=?, category_id=?, creator_id=?, priority=?, status=?, difficulty=?, estimated_minutes=?, tags=? WHERE id=?', [title, description || null, category_id || null, creator_id, priority || 'medium', status || 'draft', difficulty || 'beginner', estimated_minutes || 0, tags || null, req.params.id]);
    res.json({ message: 'Task updated' });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/pdf', async (req, res, next) => {
  try {
    const taskId = req.params.id;
    // 1️⃣ fetch task & steps
    const [[task]] = await pool.query(
      `SELECT t.*, c.name AS creator_name, cat.name AS category_name, cat.color AS category_color
       FROM tasks t
       JOIN creators c ON c.id = t.creator_id
       LEFT JOIN categories cat ON cat.id = t.category_id
       WHERE t.id = ?`,
      [taskId]
    );
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const [steps] = await pool.query(
      'SELECT * FROM task_steps WHERE task_id = ? ORDER BY step_number ASC',
      [taskId]
    );

    // 2️⃣ generate PDF with pdfkit
    const PDFDocument = require('pdfkit');
    const path = require('path');
    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    const fileName = `${task.title.replace(/\s+/g, '_')}_Task.pdf`;
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Type', 'application/pdf');
    doc.pipe(res);

    // Header
    doc.fontSize(22).fillColor('#333').text('Robo Task Hub', { align: 'center' }).moveDown(0.5);
    doc.fontSize(18).fillColor('#555').text(`Task: ${task.title}`, { underline: true }).moveDown(0.3);
    if (task.description) {
      doc.fontSize(12).fillColor('#444').text(task.description, { lineGap: 4 }).moveDown(0.5);
    }
    doc.fontSize(12).fillColor('#333').text(`Total Steps: ${steps.length}`).moveDown(0.8);

    // Steps
    steps.forEach((step, idx) => {
      doc.font('Helvetica-Bold').fontSize(14).fillColor('#222').text(`Step ${idx + 1}: ${step.title}`);
      doc.moveDown(0.2).font('Helvetica').fontSize(12).fillColor('#000').text(step.instruction || '(No instruction)', { lineGap: 2 });
      if (step.image_path) {
        const imgPath = path.join(__dirname, '..', 'public', step.image_path);
        try { doc.image(imgPath, { width: 350, align: 'center' }).moveDown(0.5); }
        catch (e) { /* ignore missing image */ }
        if (step.image_caption) {
          doc.fontSize(10).fillColor('#555').text(step.image_caption, { align: 'center' });
        }
      }
      doc.moveDown(0.8);
    });

    // Footer page numbers
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      doc.fontSize(9).fillColor('#777').text(`Page ${i + 1} of ${range.count}`, 0, doc.page.height - 30, { align: 'center' });
    }

    doc.end();
  } catch (err) {
    next(err);
  }
});

// Delete a task
router.delete('/:id', authRequired, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM tasks WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
