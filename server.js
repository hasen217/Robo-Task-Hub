const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
}
app.use(express.static('public'));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 50 });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/creators', require('./routes/creators'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/steps', require('./routes/steps'));
app.use('/api/dashboard', require('./routes/dashboard'));
// Serve uploaded step images
app.use('/uploads', express.static('public/uploads'));
// New feature routes
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/pdf', require('./routes/pdf'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// SPA fallback for built React frontend (e.g., Render / Railway deployments)
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return res.status(404).json({ error: 'Not found.' });
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global error handler so database/route errors never crash the server
app.use((err, req, res, next) => {
  console.error('API Error:', err.code || err.name, err.message);
  if (res.headersSent) return next(err);
  if (err.code === 'ECONNREFUSED' || err.code === 'ECONNRESET' || err.code === 'PROTOCOL_CONNECTION_LOST') {
    return res.status(503).json({
      error: 'Database connection lost. Make sure MySQL (MySQL80) is running and try again.',
    });
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({ error: 'Selected creator or category does not exist.' });
  }
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'A record with this value already exists.' });
  }
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Image must be 5 MB or smaller.' });
  }
  if (err.message && err.message.startsWith('Invalid file type')) {
    return res.status(400).json({ error: err.message });
  }
  res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Robo Task Hub on http://localhost:' + PORT));
