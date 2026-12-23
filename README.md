# CleanCity — Full-Stack Public Garbage Management System

This upgraded version preserves the original CleanCity pages and styling, and replaces browser-only LocalStorage with a Node.js + Express API and a persistent SQLite database.

## Stack
- Frontend: HTML, CSS, browser JavaScript
- Server: Node.js and Express
- Database: SQLite using better-sqlite3
- Photo uploads: Multer; files are stored in `uploads/`

## Requirements
- Node.js 22 LTS (recommended; the original better-sqlite3 version is compatible with this runtime)
- npm

## Run on macOS
1. Extract this ZIP.
2. Open the extracted `CleanCity_FullStack` folder in VS Code.
3. Open **Terminal → New Terminal**.
4. Run:

   ```bash
   npm install
   npm start
   ```

5. Open <http://localhost:3000>.

Keep the terminal open while demonstrating the website. Press `Control + C` to stop the server.

## Pages
- `/` — Home
- `/report.html` — Submit a complaint (photo required; max 5 MB)
- `/track.html` — View submitted complaints and status
- `/dashboard.html` — Staff queue and complaint updates

## API endpoints
- `GET /api/health` — server health check
- `POST /api/complaints` — create complaint (multipart form; field `photo`)
- `GET /api/complaints` — list complaints
- `GET /api/complaints/:id` — get one complaint by public ID
- `PATCH /api/complaints/:id` — update status, assignee, response (multipart supported; optional `afterPhoto`)

## Database and uploaded files
- SQLite database is created automatically at `data/cleancity.sqlite`.
- Uploaded images are stored in `uploads/`.
- These folders are created automatically on first run.
- Back up both `data/` and `uploads/` to preserve records and photos.

## Important demo/security note
This is a local educational project. The staff dashboard currently has no login or role-based authorization, and the API is intended for local demonstration only. Do not expose it publicly or enter real sensitive personal information. Before real deployment, add authenticated citizen/staff accounts, role-based access control, CSRF/rate limiting, stronger validation, privacy controls, audit logging, and production hosting/backup procedures.

## Data migration
The old prototype saved demo reports in browser LocalStorage. This full-stack version uses a new SQLite database and does not automatically import those browser-only records. Submit a fresh test report to verify the database flow.
