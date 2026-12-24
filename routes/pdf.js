const express = require('express');
const pool = require('../config/db');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const router = express.Router();

const COLORS = {
  primary: '#1a73e8',
  primaryDark: '#1557b0',
  primarySoft: '#e8f0fe',
  text: '#1f2937',
  muted: '#4b5563',
  lightMuted: '#6b7280',
  border: '#d1d5db',
  bgLight: '#f8fafc',
};

// Helper: fetch single task with ordered steps
async function getTaskWithSteps(taskId) {
  const [taskRows] = await pool.query(
    `SELECT t.*, c.name AS creator_name, cat.name AS category_name, cat.color AS category_color
     FROM tasks t
       JOIN creators c ON c.id = t.creator_id
       LEFT JOIN categories cat ON cat.id = t.category_id
     WHERE t.id = ?`,
    [taskId]
  );
  if (!taskRows.length) return null;
  const task = taskRows[0];
  const [steps] = await pool.query(
    'SELECT * FROM task_steps WHERE task_id = ? ORDER BY step_number ASC',
    [taskId]
  );
  task.steps = steps;
  return task;
}

// Helper: fetch all tasks (optionally filtered or by comma-separated ids) with their steps in two queries
async function getAllTasksWithSteps(filters = {}) {
  const { search, status, priority, ids } = filters;
  let sql = `SELECT t.*, c.name AS creator_name, cat.name AS category_name, cat.color AS category_color
             FROM tasks t
               JOIN creators c ON c.id = t.creator_id
               LEFT JOIN categories cat ON cat.id = t.category_id
             WHERE 1=1`;
  const params = [];
  if (ids) {
    const idList = String(ids)
      .split(',')
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    if (!idList.length) return [];
    sql += ' AND t.id IN (?)';
    params.push(idList);
  }
  if (search) {
    sql += ' AND (t.title LIKE ? OR t.description LIKE ? OR t.tags LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (status) {
    sql += ' AND t.status = ?';
    params.push(status);
  }
  if (priority) {
    sql += ' AND t.priority = ?';
    params.push(priority);
  }
  sql += ' ORDER BY t.created_at DESC';

  const [tasks] = await pool.query(sql, params);
  if (!tasks.length) return [];

  const taskIds = tasks.map((t) => t.id);
  const [allSteps] = await pool.query(
    `SELECT * FROM task_steps WHERE task_id IN (?) ORDER BY task_id ASC, step_number ASC`,
    [taskIds]
  );

  const stepsByTask = new Map();
  for (const step of allSteps) {
    if (!stepsByTask.has(step.task_id)) stepsByTask.set(step.task_id, []);
    stepsByTask.get(step.task_id).push(step);
  }

  return tasks.map((t) => ({
    ...t,
    steps: stepsByTask.get(t.id) || [],
  }));
}

function stampHeadersAndFooters(doc, headerTitle) {
  const range = doc.bufferedPageRange();
  const marginLeft = 45;
  const contentWidth = doc.page.width - marginLeft * 2;

  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    const savedMargins = { ...doc.page.margins };
    doc.page.margins = { top: 0, bottom: 0, left: 0, right: 0 };

    // Top Header
    doc.save();
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(COLORS.primary)
      .text(headerTitle, marginLeft, 24, { width: contentWidth / 2, lineBreak: false });
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLORS.lightMuted)
      .text(new Date().toLocaleDateString(), marginLeft + contentWidth / 2, 24, {
        width: contentWidth / 2,
        align: 'right',
        lineBreak: false,
      });
    doc
      .moveTo(marginLeft, 38)
      .lineTo(marginLeft + contentWidth, 38)
      .lineWidth(0.6)
      .strokeColor(COLORS.primarySoft)
      .stroke();
    doc.restore();

    // Bottom Footer
    const footerY = doc.page.height - 32;
    doc.save();
    doc
      .moveTo(marginLeft, footerY - 7)
      .lineTo(marginLeft + contentWidth, footerY - 7)
      .lineWidth(0.5)
      .strokeColor(COLORS.border)
      .stroke();
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLORS.lightMuted)
      .text('RoboTask Hub — Standard Operating Procedure', marginLeft, footerY, {
        width: contentWidth / 2,
        lineBreak: false,
      });
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(COLORS.muted)
      .text(`Page ${i + 1} of ${range.count}`, marginLeft + contentWidth / 2, footerY, {
        width: contentWidth / 2,
        align: 'right',
        lineBreak: false,
      });
    doc.restore();

    doc.page.margins = savedMargins;
  }
}

function renderTaskDetailsAndSteps(doc, task, indexNum) {
  const marginLeft = 45;
  const contentWidth = doc.page.width - marginLeft * 2;
  const bottomLimit = doc.page.height - 52;

  const ensureSpace = (needed) => {
    if (doc.y + needed > bottomLimit) {
      doc.addPage();
      doc.y = 54;
    }
  };

  // Task Banner
  ensureSpace(95);
  const bannerY = doc.y;
  doc.save();
  doc.roundedRect(marginLeft, bannerY, contentWidth, 36, 5).fill(COLORS.primarySoft);
  doc.rect(marginLeft, bannerY, 4, 36).fill(COLORS.primary);
  doc.restore();

  const headingPrefix = indexNum ? `Task ${indexNum}: ` : '';
  doc
    .font('Helvetica-Bold')
    .fontSize(14)
    .fillColor(COLORS.primaryDark)
    .text(`${headingPrefix}${task.title}`, marginLeft + 14, bannerY + 10, {
      width: contentWidth - 24,
    });
  doc.y = bannerY + 46;

  // Metadata summary
  const metaItems = [
    ['Category', task.category_name || 'Uncategorized'],
    ['Creator', task.creator_name || '—'],
    ['Priority', String(task.priority || 'medium').toUpperCase()],
    ['Status', String(task.status || 'draft').toUpperCase()],
    ['Difficulty', String(task.difficulty || 'beginner')],
    ['Est. Time', `${task.estimated_minutes || 0} min`],
    ['Tags / Materials', task.tags || '—'],
  ];

  metaItems.forEach(([label, value]) => {
    ensureSpace(18);
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(COLORS.muted)
      .text(`${label}: `, marginLeft, doc.y, { continued: true });
    doc.font('Helvetica').fillColor(COLORS.text).text(String(value));
  });

  if (task.description) {
    doc.moveDown(0.4);
    doc.font('Helvetica').fontSize(10);
    const descH = doc.heightOfString(task.description, { width: contentWidth, lineGap: 2 });
    ensureSpace(descH + 16);
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(COLORS.muted)
      .text('Overview:', marginLeft, doc.y);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(COLORS.text)
      .text(task.description, marginLeft, doc.y + 2, { width: contentWidth, lineGap: 2 });
  }

  doc.moveDown(0.6);
  ensureSpace(28);
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(COLORS.text)
    .text(`Execution Steps (${task.steps.length})`, marginLeft, doc.y);
  doc.moveDown(0.35);

  if (!task.steps.length) {
    doc
      .font('Helvetica-Oblique')
      .fontSize(9.5)
      .fillColor(COLORS.lightMuted)
      .text('No steps defined for this task yet.', marginLeft, doc.y);
    doc.moveDown(0.8);
    return;
  }

  task.steps.forEach((step) => {
    doc.font('Helvetica').fontSize(9.8);
    const instH = doc.heightOfString(step.instruction || '', {
      width: contentWidth - 26,
      lineGap: 2,
    });
    ensureSpace(instH + 42);

    const stepY = doc.y;
    doc.save();
    doc.circle(marginLeft + 9, stepY + 7, 8).fill(COLORS.primary);
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#ffffff')
      .text(String(step.step_number), marginLeft + 1, stepY + 3.5, {
        width: 16,
        align: 'center',
      });
    doc.restore();

    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor(COLORS.text)
      .text(step.title, marginLeft + 24, stepY + 1, { width: contentWidth - 24 });

    if (step.estimated_minutes) {
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(COLORS.lightMuted)
        .text(`Estimated time: ${step.estimated_minutes} min`, marginLeft + 24, doc.y + 1);
    }

    doc
      .font('Helvetica')
      .fontSize(9.8)
      .fillColor(COLORS.muted)
      .text(step.instruction || '(No instruction)', marginLeft + 24, doc.y + 3, {
        width: contentWidth - 24,
        lineGap: 2,
      });

    if (step.image_path) {
      const cleanRel = step.image_path.replace(/^\/+/, '');
      const imgPath = path.join(__dirname, '..', 'public', cleanRel);
      if (fs.existsSync(imgPath)) {
        try {
          ensureSpace(210);
          doc.moveDown(0.3);
          doc.image(imgPath, marginLeft + 24, doc.y, { fit: [380, 190] });
          doc.y += 196;
          if (step.image_caption) {
            doc
              .font('Helvetica-Oblique')
              .fontSize(8.5)
              .fillColor(COLORS.lightMuted)
              .text(step.image_caption, marginLeft + 24, doc.y);
          }
        } catch (_) {
          // Ignore unreadable image files
        }
      }
    }

    doc.moveDown(0.55);
  });
}

// Download SOP PDF for ALL or SELECTED tasks (with optional ?ids=1,2&search=&status=&priority=)
router.get('/all', async (req, res) => {
  try {
    const tasks = await getAllTasksWithSteps(req.query);
    const isSelected = Boolean(req.query.ids);
    const outFileName = isSelected
      ? 'RoboTask_Hub_Selected_Tasks_SOP.pdf'
      : 'RoboTask_Hub_All_Tasks_SOP.pdf';
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 54, bottom: 52, left: 45, right: 45 },
      bufferPages: true,
    });

    const buffers = [];
    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => {
      const pdfData = Buffer.concat(buffers);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${outFileName}"`,
        'Content-Length': pdfData.length,
      });
      res.send(pdfData);
    });

    const marginLeft = 45;
    const contentWidth = doc.page.width - marginLeft * 2;
    const totalSteps = tasks.reduce((sum, t) => sum + t.steps.length, 0);

    // Cover / Summary Section
    doc.save();
    doc.roundedRect(marginLeft, 65, contentWidth, 98, 6).fill(COLORS.primarySoft);
    doc.rect(marginLeft, 65, 5, 98).fill(COLORS.primary);
    doc.restore();

    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor(COLORS.primary)
      .text('STANDARD OPERATING PROCEDURES — COMPLETE TASK HANDBOOK', marginLeft + 18, 80);
    doc
      .font('Helvetica-Bold')
      .fontSize(22)
      .fillColor(COLORS.text)
      .text('RoboTask Hub — All Tasks SOP', marginLeft + 18, 98);
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor(COLORS.muted)
      .text(
        `Generated: ${new Date().toLocaleString()}   |   Total Tasks: ${tasks.length}   |   Total Steps: ${totalSteps}`,
        marginLeft + 18,
        130
      );

    doc.y = 182;

    if (!tasks.length) {
      doc
        .font('Helvetica')
        .fontSize(12)
        .fillColor(COLORS.muted)
        .text('No tasks found matching the current selection.', marginLeft, doc.y);
    } else {
      // Quick Task Index on Cover
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor(COLORS.primaryDark)
        .text('Included Tasks Index', marginLeft, doc.y);
      doc.moveDown(0.4);

      tasks.forEach((t, idx) => {
        if (doc.y > doc.page.height - 60) {
          doc.addPage();
          doc.y = 54;
        }
        doc
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .fillColor(COLORS.text)
          .text(`${idx + 1}. ${t.title}`, marginLeft + 8, doc.y, { continued: true });
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(COLORS.lightMuted)
          .text(`  [${t.priority} | ${t.status} | ${t.steps.length} steps]`);
      });

      // Render each task SOP on a fresh page
      tasks.forEach((task, idx) => {
        doc.addPage();
        doc.y = 54;
        renderTaskDetailsAndSteps(doc, task, idx + 1);
      });
    }

    stampHeadersAndFooters(doc, 'RoboTask Hub — All Tasks SOP');
    doc.end();
  } catch (err) {
    console.error('All Tasks SOP PDF error:', err);
    res.status(500).json({ error: 'Failed to generate All Tasks SOP PDF' });
  }
});

// Download SOP PDF for a SINGLE task
router.get('/task/:id', async (req, res) => {
  try {
    const task = await getTaskWithSteps(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 54, bottom: 52, left: 45, right: 45 },
      bufferPages: true,
    });

    const buffers = [];
    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => {
      const pdfData = Buffer.concat(buffers);
      const safeName = task.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${safeName}_SOP.pdf"`,
        'Content-Length': pdfData.length,
      });
      res.send(pdfData);
    });

    renderTaskDetailsAndSteps(doc, task, null);
    stampHeadersAndFooters(doc, 'RoboTask Hub — Task SOP');
    doc.end();
  } catch (err) {
    console.error('Task SOP PDF error:', err);
    res.status(500).json({ error: 'PDF generation failed' });
  }
});

module.exports = router;
