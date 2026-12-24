/**
 * RoboTask Hub — Standard Operating Procedure (SOP) PDF Generator
 *
 * Uses PDFKit (already installed in package.json) to build a clean,
 * print-ready A4 PDF at C:\Users\A.C\Desktop\RoboTask Hub\RoboTask-SOP.pdf.
 *
 * Run: node scripts/generate-sop.js
 */

const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const OUTPUT_PATH = path.resolve(__dirname, '..', 'RoboTask-SOP.pdf');
const PKG_PATH = path.resolve(__dirname, '..', 'package.json');

// Read project metadata dynamically from package.json when available
let pkg = { name: 'robo-task-hub', version: '1.0.0' };
try {
  pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
} catch (_) {
  // Fallback to defaults if package.json cannot be read
}

const COLORS = {
  primary: '#1a73e8',
  primaryDark: '#1557b0',
  primarySoft: '#e8f0fe',
  text: '#1f2937',
  muted: '#4b5563',
  lightMuted: '#6b7280',
  border: '#d1d5db',
  codeBg: '#f3f4f6',
  rowAlt: '#f8fafc',
  white: '#ffffff',
  success: '#137333',
  warning: '#b06000',
};

const PAGE = {
  size: 'A4', // 595.28 x 841.89 pt
  marginLeft: 50,
  marginRight: 50,
  marginTop: 70,
  marginBottom: 56,
};

const doc = new PDFDocument({
  size: PAGE.size,
  margins: {
    top: PAGE.marginTop,
    bottom: PAGE.marginBottom,
    left: PAGE.marginLeft,
    right: PAGE.marginRight,
  },
  bufferPages: true,
  info: {
    Title: 'RoboTask Hub - Standard Operating Procedure (SOP)',
    Author: 'RoboTask Hub Engineering Team',
    Subject: 'Setup, Development, Troubleshooting, Git & Deployment SOP',
    Keywords: 'RoboTask Hub, SOP, Node.js, Express, React, Vite, Deployment',
  },
});

const stream = fs.createWriteStream(OUTPUT_PATH);
doc.pipe(stream);

const contentWidth = doc.page.width - PAGE.marginLeft - PAGE.marginRight;
const bottomLimit = () => doc.page.height - PAGE.marginBottom;

function ensureSpace(requiredHeight) {
  if (doc.y + requiredHeight > bottomLimit()) {
    doc.addPage();
    doc.y = PAGE.marginTop;
  }
}

function drawSectionHeading(num, title) {
  ensureSpace(44);
  doc.moveDown(0.6);
  const startY = doc.y;

  // Blue accent pill / bar on left
  doc.save();
  doc.rect(PAGE.marginLeft, startY + 2, 4, 18).fill(COLORS.primary);
  doc.restore();

  doc
    .font('Helvetica-Bold')
    .fontSize(14)
    .fillColor(COLORS.primaryDark)
    .text(`${num}. ${title}`, PAGE.marginLeft + 12, startY, {
      width: contentWidth - 12,
    });

  const lineY = doc.y + 3;
  doc.save();
  doc
    .moveTo(PAGE.marginLeft, lineY)
    .lineTo(PAGE.marginLeft + contentWidth, lineY)
    .lineWidth(0.75)
    .strokeColor(COLORS.border)
    .stroke();
  doc.restore();

  doc.y = lineY + 10;
}

function drawSubheading(title) {
  ensureSpace(26);
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(COLORS.text)
    .text(title, PAGE.marginLeft, doc.y, { width: contentWidth });
  doc.moveDown(0.35);
}

function drawParagraph(text, options = {}) {
  doc.font('Helvetica').fontSize(10).fillColor(COLORS.text);
  const h = doc.heightOfString(text, { width: contentWidth, lineGap: 3 });
  ensureSpace(h + 8);
  doc.text(text, PAGE.marginLeft, doc.y, {
    width: contentWidth,
    lineGap: 3,
    ...options,
  });
  doc.moveDown(0.45);
}

function drawNumberedStep(stepNum, title, detail) {
  doc.font('Helvetica-Bold').fontSize(10);
  const titleH = doc.heightOfString(`${stepNum}. ${title}`, { width: contentWidth - 20 });
  doc.font('Helvetica').fontSize(9.5);
  const detailH = detail
    ? doc.heightOfString(detail, { width: contentWidth - 20, lineGap: 2 })
    : 0;
  ensureSpace(titleH + detailH + 12);

  const y = doc.y;
  doc.save();
  doc.circle(PAGE.marginLeft + 8, y + 6, 8).fill(COLORS.primary);
  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor(COLORS.white)
    .text(String(stepNum), PAGE.marginLeft, y + 2.5, { width: 16, align: 'center' });
  doc.restore();

  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor(COLORS.text)
    .text(title, PAGE.marginLeft + 24, y + 1, { width: contentWidth - 24 });

  if (detail) {
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor(COLORS.muted)
      .text(detail, PAGE.marginLeft + 24, doc.y + 1, {
        width: contentWidth - 24,
        lineGap: 2,
      });
  }
  doc.moveDown(0.45);
}

function drawBullet(text) {
  doc.font('Helvetica').fontSize(9.8);
  const h = doc.heightOfString(text, { width: contentWidth - 16, lineGap: 2.5 });
  ensureSpace(h + 6);
  const y = doc.y;
  doc.save();
  doc.circle(PAGE.marginLeft + 5, y + 5, 2).fill(COLORS.primary);
  doc.restore();
  doc
    .font('Helvetica')
    .fontSize(9.8)
    .fillColor(COLORS.text)
    .text(text, PAGE.marginLeft + 15, y, {
      width: contentWidth - 15,
      lineGap: 2.5,
    });
  doc.moveDown(0.25);
}

function drawCodeBlock(codeText, caption) {
  const paddingX = 12;
  const paddingY = 9;
  doc.font('Courier').fontSize(8.8);
  const codeWidth = contentWidth - paddingX * 2;
  const textHeight = doc.heightOfString(codeText, { width: codeWidth, lineGap: 2.5 });
  const boxHeight = textHeight + paddingY * 2;
  const captionHeight = caption ? 15 : 0;

  ensureSpace(boxHeight + captionHeight + 10);

  if (caption) {
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor(COLORS.muted)
      .text(caption, PAGE.marginLeft, doc.y);
    doc.moveDown(0.2);
  }

  const boxY = doc.y;
  doc.save();
  doc
    .roundedRect(PAGE.marginLeft, boxY, contentWidth, boxHeight, 4)
    .fillAndStroke(COLORS.codeBg, COLORS.border);
  doc.rect(PAGE.marginLeft, boxY, 3, boxHeight).fill(COLORS.primary);
  doc.restore();

  doc
    .font('Courier')
    .fontSize(8.8)
    .fillColor('#111827')
    .text(codeText, PAGE.marginLeft + paddingX, boxY + paddingY, {
      width: codeWidth,
      lineGap: 2.5,
    });

  doc.y = boxY + boxHeight + 8;
}

function drawTable(headers, rows, colRatios) {
  const colWidths = colRatios.map((r) => Math.floor(contentWidth * r));
  // Adjust last column to match exact contentWidth
  const sum = colWidths.reduce((a, b) => a + b, 0);
  colWidths[colWidths.length - 1] += contentWidth - sum;

  const cellPadX = 8;
  const cellPadY = 7;

  function renderHeader() {
    doc.font('Helvetica-Bold').fontSize(9);
    const headerHeights = headers.map((h, i) =>
      doc.heightOfString(h, { width: colWidths[i] - cellPadX * 2 })
    );
    const rowH = Math.max(...headerHeights) + cellPadY * 2;

    ensureSpace(rowH + 24);
    const y = doc.y;

    doc.save();
    doc.rect(PAGE.marginLeft, y, contentWidth, rowH).fill(COLORS.primary);
    doc.restore();

    let x = PAGE.marginLeft;
    headers.forEach((h, i) => {
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(COLORS.white)
        .text(h, x + cellPadX, y + cellPadY, {
          width: colWidths[i] - cellPadX * 2,
        });
      x += colWidths[i];
    });

    doc.y = y + rowH;
  }

  renderHeader();

  rows.forEach((row, rowIdx) => {
    doc.font('Helvetica').fontSize(8.8);
    const heights = row.map((cell, i) =>
      doc.heightOfString(String(cell), {
        width: colWidths[i] - cellPadX * 2,
        lineGap: 2,
      })
    );
    const rowH = Math.max(...heights) + cellPadY * 2;

    if (doc.y + rowH > bottomLimit()) {
      doc.addPage();
      doc.y = PAGE.marginTop;
      renderHeader();
    }

    const y = doc.y;
    const bg = rowIdx % 2 === 1 ? COLORS.rowAlt : COLORS.white;

    doc.save();
    doc
      .rect(PAGE.marginLeft, y, contentWidth, rowH)
      .fillAndStroke(bg, COLORS.border);
    doc.restore();

    let x = PAGE.marginLeft;
    row.forEach((cell, i) => {
      if (i > 0) {
        doc.save();
        doc
          .moveTo(x, y)
          .lineTo(x, y + rowH)
          .lineWidth(0.5)
          .strokeColor(COLORS.border)
          .stroke();
        doc.restore();
      }
      doc
        .font(i === 0 ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8.8)
        .fillColor(COLORS.text)
        .text(String(cell), x + cellPadX, y + cellPadY, {
          width: colWidths[i] - cellPadX * 2,
          lineGap: 2,
        });
      x += colWidths[i];
    });

    doc.y = y + rowH;
  });

  doc.moveDown(0.7);
}

// ============================================================================
// PAGE 1: TITLE PAGE
// ============================================================================
const heroY = 120;
doc.save();
doc
  .roundedRect(PAGE.marginLeft, heroY, contentWidth, 185, 8)
  .fill(COLORS.primarySoft);
doc.rect(PAGE.marginLeft, heroY, 8, 185).fill(COLORS.primary);
doc.restore();

doc
  .font('Helvetica-Bold')
  .fontSize(11)
  .fillColor(COLORS.primary)
  .text('STANDARD OPERATING PROCEDURE (SOP)', PAGE.marginLeft + 26, heroY + 26, {
    width: contentWidth - 40,
  });

doc
  .font('Helvetica-Bold')
  .fontSize(30)
  .fillColor(COLORS.text)
  .text('RoboTask Hub', PAGE.marginLeft + 26, heroY + 50, {
    width: contentWidth - 40,
  });

doc
  .font('Helvetica')
  .fontSize(13)
  .fillColor(COLORS.muted)
  .text(
    'Task Management, Workflow Steps & Automation Dashboard Operations Guide',
    PAGE.marginLeft + 26,
    heroY + 92,
    { width: contentWidth - 44, lineGap: 3 }
  );

doc
  .font('Helvetica')
  .fontSize(9.5)
  .fillColor(COLORS.lightMuted)
  .text(
    'Covers local setup, error recovery, daily editing workflow, repository layout, Git conventions, production deployment, and product roadmap.',
    PAGE.marginLeft + 26,
    heroY + 135,
    { width: contentWidth - 44, lineGap: 2.5 }
  );

// Metadata Grid on Title Page
const metaY = heroY + 215;
const metaRows = [
  ['Project Name', 'RoboTask Hub (' + (pkg.name || 'robo-task-hub') + ')'],
  ['Document Version', 'v' + (pkg.version || '1.0.0') + ' (SOP Rev 1.0)'],
  ['Date', 'December 7, 2026'],
  ['Author', 'RoboTask Hub Engineering Team'],
  ['Workspace Path', 'C:\\Users\\A.C\\Desktop\\RoboTask Hub'],
  ['Runtime Stack', 'Node.js + Express + MySQL (Upgrading to React + TS + Vite)'],
];

doc.y = metaY;
drawTable(['Document Attribute', 'Details'], metaRows, [0.32, 0.68]);

// Quick Table of Contents Box
const tocY = doc.y + 10;
doc.save();
doc
  .roundedRect(PAGE.marginLeft, tocY, contentWidth, 195, 6)
  .fillAndStroke(COLORS.white, COLORS.border);
doc.restore();

doc
  .font('Helvetica-Bold')
  .fontSize(11)
  .fillColor(COLORS.primaryDark)
  .text('Document Contents', PAGE.marginLeft + 16, tocY + 14);

const tocItems = [
  '1. Project Overview',
  '2. Prerequisites & Version Checks',
  '3. Step-by-Step Setup Instructions',
  '4. Common Errors & Fixes',
  '5. Daily Editing Workflow',
  '6. Folder Structure (Current & Target)',
  '7. Git Workflow',
  '8. Deployment Checklist',
  '9. Future Roadmap',
];

let itemY = tocY + 38;
tocItems.forEach((item, idx) => {
  const col = idx < 5 ? 0 : 1;
  const row = idx < 5 ? idx : idx - 5;
  const xPos = PAGE.marginLeft + 16 + col * (contentWidth / 2 - 10);
  const yPos = itemY + row * 24;
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(COLORS.text)
    .text(item, xPos, yPos, { width: contentWidth / 2 - 20 });
});

// ============================================================================
// PAGE 2+: MAIN SOP SECTIONS
// ============================================================================
doc.addPage();
doc.y = PAGE.marginTop;

// 1. Project Overview
drawSectionHeading(1, 'Project Overview');
drawParagraph(
  'RoboTask Hub is a centralized task management, step-by-step knowledge workflow, and automation dashboard built for robotics and engineering teams. It enables authenticated administrators and creators to organize tasks by category, priority, difficulty, and tags, attach illustrated execution steps, track progress metrics, and export task guides directly to PDF.'
);
drawParagraph(
  'The current workspace runs an Express.js + MySQL REST API with JWT authentication and a web dashboard, and is structured to support a seamless upgrade to a React + TypeScript + Vite + Tailwind CSS frontend.'
);

// 2. Prerequisites
drawSectionHeading(2, 'Prerequisites');
drawParagraph(
  'Before setting up or modifying RoboTask Hub locally, verify that the following tools are installed on your Windows workstation:'
);
drawTable(
  ['Tool', 'Recommended Version', 'Verification Command', 'Notes'],
  [
    ['Node.js', 'v20.x LTS or newer (v24.x verified)', 'node -v', 'Includes core runtime for Express & Vite'],
    ['npm', 'v10.x or newer', 'npm -v', 'Bundled with Node.js for package management'],
    ['Git', 'v2.40+ (Windows)', 'git --version', 'Version control and remote repository sync'],
    ['VS Code', 'Latest Stable (1.85+)', 'code --version', 'Primary IDE with TS, ESLint & Prettier extensions'],
    ['MySQL Server', 'v8.0+ (for API DB)', 'mysql --version', 'Required when running backend routes against .env'],
  ],
  [0.16, 0.25, 0.23, 0.36]
);

// 3. Setup Steps
drawSectionHeading(3, 'Setup Steps');
drawParagraph(
  'Follow these steps in PowerShell or Windows Terminal from a fresh clone or existing workspace:'
);

drawNumberedStep(
  1,
  'Navigate into the project folder',
  'Open PowerShell and change directory to the RoboTask Hub root folder.'
);
drawCodeBlock('cd "C:\\Users\\A.C\\Desktop\\RoboTask Hub"');

drawNumberedStep(
  2,
  'Verify package.json exists',
  'Confirm you are in the project root and that package.json is present.'
);
drawCodeBlock('Test-Path package.json   # Should return True\nGet-ChildItem package.json');

drawNumberedStep(
  3,
  'Install dependencies',
  'Install all Node modules defined in package.json and package-lock.json.'
);
drawCodeBlock('npm install');

drawNumberedStep(
  4,
  'Inspect available scripts in package.json',
  'Review configured start, dev, build, and test scripts before launching.'
);
drawCodeBlock(
  'npm run\n# Current scripts: "start": "node server.js", "dev": "nodemon server.js"\n# After React/Vite upgrade: "start": "vite", "dev": "concurrently ..."'
);

drawNumberedStep(
  5,
  'Start the application',
  'Launch the server (or Vite dev server once upgraded) and open the local URL shown in terminal.'
);
drawCodeBlock('npm start\n# For auto-reload during development:\nnpm run dev');

// 4. Common Errors & Fixes
drawSectionHeading(4, 'Common Errors & Fixes');
drawParagraph(
  'Use the troubleshooting matrix below to resolve the most frequent local environment issues:'
);
drawTable(
  ['Error Message / Symptom', 'Root Cause', 'Verified Fix'],
  [
    [
      'npm ERR! Missing script: "start"',
      'Running npm start outside the project root, or package.json lacks a "start" entry under "scripts".',
      '1) cd into "C:\\Users\\A.C\\Desktop\\RoboTask Hub".\n2) Verify package.json has "scripts": { "start": "node server.js" } (or "vite" in Vite setup).',
    ],
    [
      'PowerShell: running scripts is disabled on this system (PSSecurityException)',
      'Windows default Restricted execution policy blocks npm.ps1 / npx.ps1 shims.',
      'Run once in PowerShell:\nSet-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned\nConfirm with "Y", then re-run npm start.',
    ],
    [
      'Error: listen EADDRINUSE: address already in use :::3000 (or 5173)',
      'Another process or stale Node server is still occupying the target port.',
      'Find & stop process:\nnetstat -ano | findstr :3000\ntaskkill /PID <PID> /F\nOr set PORT=3001 in .env (or pass --port 5174 for Vite).',
    ],
    [
      'MySQL error: Access denied / ECONNREFUSED',
      'MySQL service is stopped or .env DB credentials do not match.',
      'Start MySQL service in Windows Services and verify DB_HOST, DB_USER, DB_PASSWORD, DB_NAME in .env.',
    ],
  ],
  [0.27, 0.30, 0.43]
);

// 5. Editing Workflow
drawSectionHeading(5, 'Editing Workflow');
drawParagraph(
  'Keep development fast and predictable with the following edit-save-verify loop:'
);
drawNumberedStep(
  1,
  'Open the workspace in VS Code',
  'Launch VS Code directly from the project root so terminal paths and extensions align.'
);
drawCodeBlock('code "C:\\Users\\A.C\\Desktop\\RoboTask Hub"');

drawNumberedStep(
  2,
  'Run in watch / hot-reload mode',
  'Use npm run dev instead of npm start while actively coding. Nodemon restarts the Express API on backend edits, and Vite HMR updates React components instantaneously without losing state.'
);
drawNumberedStep(
  3,
  'Edit modular files cleanly',
  'Update backend logic in routes/ and middleware/, or frontend UI in src/features/ and src/components/. Save with Ctrl+S and verify changes in the browser and terminal logs.'
);
drawNumberedStep(
  4,
  'Format & lint before committing',
  'Enable Format on Save in VS Code (Prettier) and run ESLint / TypeScript checks before pushing.'
);

// 6. Folder Structure
drawSectionHeading(6, 'Folder Structure');
drawParagraph(
  'Below is the recommended modular project layout combining the existing Express backend with the target React + TypeScript + Vite frontend architecture:'
);
drawCodeBlock(
  `RoboTask Hub/
|-- src/                      # React + TypeScript + Vite Frontend
|   |-- api/                  # Typed API clients & offline sync queue
|   |-- components/           # Shared UI primitives (Button, Card, Modal, Skeleton)
|   |-- features/             # Domain modules (tasks, kanban, calendar, analytics, auth)
|   |-- hooks/                # Reusable hooks (useTheme, useDebounce, useDraftAutoSave)
|   |-- lib/                  # Utilities, Zod schemas, localStorage helpers
|   |-- pages/                # Route-level pages (Landing, Dashboard, Board, Settings)
|   |-- App.tsx               # Root router & providers
|   +-- main.tsx              # Vite entry point
|-- routes/                   # Express API routes (auth, tasks, steps, creators, pdf)
|-- middleware/               # Auth JWT guards, Zod validation, rate limiters
|-- config/                   # Environment & database connection pool
|-- database/ & migrations/   # SQL schemas and incremental DB migrations
|-- public/uploads/           # Uploaded step reference images
|-- scripts/                  # Utility scripts (e.g., generate-sop.js)
|-- server.js                 # Express API server entry point
|-- .env.example              # Safe environment variable template
+-- package.json              # Scripts ("start", "dev", "build", "test")`,
  'Recommended Project Tree'
);

// 7. Git Workflow
drawSectionHeading(7, 'Git Workflow');
drawParagraph(
  'Follow a clean commit cycle for every feature, bug fix, or documentation update. Never commit .env files or node_modules/.'
);
drawCodeBlock(
  `# 1. Check modified and untracked files
git status

# 2. Stage changes (or stage specific files)
git add .

# 3. Commit with a clear conventional message
git commit -m "feat(tasks): add kanban drag-and-drop and draft autosave"

# 4. Pull latest remote changes before pushing
git pull --rebase origin main

# 5. Push to remote repository
git push origin main`,
  'Standard Git Commands'
);

// 8. Deployment Checklist
drawSectionHeading(8, 'Deployment Checklist');
drawParagraph(
  'Complete every item below before promoting a release to staging or production:'
);
drawBullet('[ ] Environment Variables: Populate .env from .env.example (PORT, DB_*, JWT_SECRET, CORS_ORIGIN). Confirm strong unique JWT_SECRET.');
drawBullet('[ ] Database Migrations: Run schema/migrations on target database and verify connection health.');
drawBullet('[ ] Typecheck & Lint: Run TypeScript compiler (tsc --noEmit) and ESLint with zero errors.');
drawBullet('[ ] Automated Tests: Run Vitest unit & integration tests (npm test) and confirm 100% pass.');
drawBullet('[ ] Production Build: Run npm run build (Vite) and verify dist/ bundle outputs cleanly.');
drawBullet('[ ] Security & Rate Limiting: Verify express-rate-limit, Zod input validation, and CORS origins.');
drawBullet('[ ] Smoke Test: Deploy app, check GET /api/health returns 200 OK, test login, task CRUD, and PDF export.');

// 9. Future Roadmap
drawSectionHeading(9, 'Future Roadmap');
drawParagraph(
  'Planned enhancements designed to scale RoboTask Hub into a multi-team production platform:'
);
drawTable(
  ['Feature / Initiative', 'Description', 'Priority', 'Status'],
  [
    ['React + TS + Vite + Tailwind UI', 'Modern component architecture with dark/light mode & Framer Motion', 'P0 (Critical)', 'Planned'],
    ['Kanban Board (Drag & Drop)', 'Sortable status columns with optimistic updates and smooth transitions', 'P0 (Critical)', 'Planned'],
    ['Offline Sync & Auto-Save Drafts', 'localStorage draft persistence and offline mutation queue', 'P1 (High)', 'Planned'],
    ['Bulk Actions & Undo Delete', 'Multi-select complete/delete with toast undo recovery', 'P1 (High)', 'Planned'],
    ['Recurring Tasks & Calendar View', 'Scheduled repeat rules plus monthly/weekly calendar grid', 'P1 (High)', 'Planned'],
    ['Team Workspaces & RBAC', 'Shared workspaces, user roles, comments, and activity feed', 'P2 (Medium)', 'Planned'],
    ['Analytics & Import/Export', 'Interactive charts plus JSON/CSV task import and export', 'P2 (Medium)', 'Planned'],
    ['Docker & Vitest CI Suite', 'Containerized deployment and automated unit/integration tests', 'P2 (Medium)', 'Planned'],
  ],
  [0.27, 0.43, 0.15, 0.15]
);

// ============================================================================
// STAMP CONSISTENT HEADER & FOOTER ON EVERY PAGE
// ============================================================================
const range = doc.bufferedPageRange();
for (let i = 0; i < range.count; i++) {
  doc.switchToPage(i);

  // Temporarily clear page margins so header/footer text never triggers auto-page-breaks
  const savedMargins = { ...doc.page.margins };
  doc.page.margins = { top: 0, bottom: 0, left: 0, right: 0 };

  // Header on EVERY page
  const headerY = 26;
  doc.save();
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor(COLORS.primary)
    .text('RoboTask Hub \u2014 SOP', PAGE.marginLeft, headerY, {
      width: contentWidth / 2,
      align: 'left',
      lineBreak: false,
    });

  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORS.lightMuted)
    .text(`v${pkg.version || '1.0.0'}  |  Internal Operations Guide`, PAGE.marginLeft + contentWidth / 2, headerY, {
      width: contentWidth / 2,
      align: 'right',
      lineBreak: false,
    });

  doc
    .moveTo(PAGE.marginLeft, headerY + 15)
    .lineTo(PAGE.marginLeft + contentWidth, headerY + 15)
    .lineWidth(0.75)
    .strokeColor(COLORS.primarySoft)
    .stroke();
  doc.restore();

  // Footer with page numbers on EVERY page
  const footerY = doc.page.height - 34;
  doc.save();
  doc
    .moveTo(PAGE.marginLeft, footerY - 8)
    .lineTo(PAGE.marginLeft + contentWidth, footerY - 8)
    .lineWidth(0.5)
    .strokeColor(COLORS.border)
    .stroke();

  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORS.lightMuted)
    .text('RoboTask Hub Documentation', PAGE.marginLeft, footerY, {
      width: contentWidth / 2,
      align: 'left',
      lineBreak: false,
    });

  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor(COLORS.muted)
    .text(`Page ${i + 1} of ${range.count}`, PAGE.marginLeft + contentWidth / 2, footerY, {
      width: contentWidth / 2,
      align: 'right',
      lineBreak: false,
    });
  doc.restore();

  doc.page.margins = savedMargins;
}

doc.end();

stream.on('finish', () => {
  const stats = fs.statSync(OUTPUT_PATH);
  console.log(`SOP PDF generated successfully: ${OUTPUT_PATH} (${stats.size} bytes, ${range.count} pages)`);
});

stream.on('error', (err) => {
  console.error('Failed to write PDF:', err);
  process.exit(1);
});
