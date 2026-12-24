# RoboTask Hub

Modern Task Management, Step-by-Step Knowledge Workflows, and SOP Automation Dashboard.

**[Live Demo (GitHub Pages)](https://hasen217.github.io/Robo-Task-Hub/)** — Demo login: `admin@robo.com` / `Admin@123`

## Tech Stack
- **Frontend**: React 19, TypeScript (strict), Vite, Tailwind CSS, Framer Motion, `@dnd-kit`, Sonner, Zod
- **Backend**: Node.js, Express, MySQL (`mysql2`), JWT Auth, Multer image uploads, PDFKit SOP exports
- **Testing**: Vitest + React Testing Library

## Quick Start (Local)
1. Copy `.env.example` to `.env` and set your MySQL & `JWT_SECRET` values.
2. Import the database schema:
   - `database/schema.sql`
   - `migrations/20231128_add_step_images.sql`
3. Install dependencies:
   ```bash
   npm install
   ```
4. Run both the Express API (`:3000`) and Vite React frontend (`:5173`):
   ```bash
   npm run dev
   ```
   Then open `http://localhost:5173`.

## Instant Live Preview on GitHub Pages (Demo Mode)
This repository includes `.github/workflows/deploy.yml`, which automatically builds and publishes a **no-backend Live Demo** to GitHub Pages using browser `localStorage` data (including step image upload previews and downloadable HTML SOP reports).

1. Push this project to a GitHub repository (`.gitignore` already keeps `.env` and `node_modules/` private).
2. On GitHub, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Push to `main` (or run the workflow manually from the **Actions** tab).
5. Your live output URL will appear at:
   `https://<your-username>.github.io/<your-repo-name>/`

**Demo Login:** `admin@robo.com` / `Admin@123` (or register any account in demo mode).

> **Note:** Demo Mode stores data in each visitor's browser only. For a shared database and real PDF exports, deploy the full-stack app below.

## Full-Stack Cloud Deploy (Real Node.js + MySQL)
Use the included `render.yaml` (**Render**) or `railway.json` (**Railway**) to run both the Express API and built React frontend together:

1. Create a hosted MySQL database (e.g., Railway MySQL, Aiven, or PlanetScale/TiDB Cloud) and run `database/schema.sql` followed by `migrations/20231128_add_step_images.sql`.
2. Connect your GitHub repository to **Render** (Blueprint via `render.yaml`) or **Railway** (auto-detects `railway.json`).
3. Set these environment variables:
   - `DB_HOST`
   - `DB_USER`
   - `DB_PASSWORD`
   - `DB_NAME` (`robo_task_hub`)
   - `JWT_SECRET` (a long random string)
   - `JWT_EXPIRES` (`8h`)
4. Deploy! Both platforms run `npm ci && npm run build` and start `node server.js` (health check: `/api/health`).
5. Paste the live URL into your GitHub repository's **About → Website** field so visitors can open it with one click.

## Available Scripts
- `npm run dev` — Runs Express backend (`nodemon server.js`) + Vite concurrently
- `npm start` — Starts Vite frontend dev server only (`http://localhost:5173`)
- `npm run server` — Runs Express production server (`node server.js`)
- `npm run build` — Builds production frontend into `dist/`
- `npm run typecheck` — Runs strict TypeScript checks (`tsc --noEmit`)
- `npm test` — Runs Vitest unit tests
- `npm run sop` — Regenerates `RoboTask-SOP.pdf`
