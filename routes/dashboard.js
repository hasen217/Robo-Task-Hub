const express = require('express');
const pool = require('../config/db');
const router = express.Router();

router.get('/stats', async (req, res, next) => {
  try {
    const [[{ total_tasks }]] = await pool.query('SELECT COUNT(*) AS total_tasks FROM tasks');
    const [[{ total_creators }]] = await pool.query('SELECT COUNT(*) AS total_creators FROM creators');
    const [[{ total_steps }]] = await pool.query('SELECT COUNT(*) AS total_steps FROM task_steps');
    const [[{ published }]] = await pool.query("SELECT COUNT(*) AS published FROM tasks WHERE status='published'");
    const [[{ drafts }]] = await pool.query("SELECT COUNT(*) AS drafts FROM tasks WHERE status='draft'");
    res.json({ total_tasks, total_creators, total_steps, published, drafts });
  } catch (err) {
    next(err);
  }
});

router.get('/by-category', async (req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT cat.name, cat.color, COUNT(t.id) AS count FROM categories cat LEFT JOIN tasks t ON t.category_id = cat.id GROUP BY cat.id ORDER BY count DESC");
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/by-priority', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT priority, COUNT(*) AS count FROM tasks GROUP BY priority');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/recent-tasks', async (req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT t.id, t.title, t.status, t.priority, t.created_at, c.name AS creator_name FROM tasks t JOIN creators c ON c.id = t.creator_id ORDER BY t.created_at DESC LIMIT 8");
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
