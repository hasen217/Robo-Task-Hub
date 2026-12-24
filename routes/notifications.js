const express = require('express');
const router = express.Router();
const { authRequired } = require('./_auth');

// Stub: return empty list of notifications for the logged‑in admin.
router.get('/', authRequired, (req, res) => {
  res.json([]);
});

module.exports = router;
