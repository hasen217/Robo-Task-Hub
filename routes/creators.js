const express = require('express');
const pool = require('../config/db');
const { validateCreator } = require('../middleware/validate');
const { authRequired } = require('./_auth');
const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query("SELECT c.*, COUNT(t.id) AS task_count FROM creators c LEFT JOIN tasks t ON t.creator_id = c.id GROUP BY c.id ORDER BY c.created_at DESC");
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', authRequired, async (req, res, next) => {
  try {
    const e = validateCreator(req.body);
    if (e.length) return res.status(400).json({ errors: e });
    const { name, email, bio, avatar_url, status } = req.body;
    const [r] = await pool.query('INSERT INTO creators (name, email, bio, avatar_url, status) VALUES (?,?,?,?,?)', [name, email || null, bio || null, avatar_url || null, status || 'active']);
    res.status(201).json({ id: r.insertId });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authRequired, async (req, res, next) => {
  try {
    const e = validateCreator(req.body);
    if (e.length) return res.status(400).json({ errors: e });
    const { name, email, bio, avatar_url, status } = req.body;
    await pool.query('UPDATE creators SET name=?, email=?, bio=?, avatar_url=?, status=? WHERE id=?', [name, email || null, bio || null, avatar_url || null, status || 'active', req.params.id]);
    res.json({ message: 'Updated' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authRequired, async (req, res, next) => {
  try {
    await pool.query('DELETE FROM creators WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
