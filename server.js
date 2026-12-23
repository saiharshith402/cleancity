const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const uploadDir = path.join(ROOT, 'uploads');
const dataDir = path.join(ROOT, 'data');
fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'cleancity.sqlite'));
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS complaints (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 public_id TEXT UNIQUE NOT NULL,
 category TEXT NOT NULL,
 description TEXT NOT NULL,
 landmark TEXT DEFAULT '',
 priority TEXT DEFAULT 'Normal',
 address TEXT NOT NULL,
 latitude REAL,
 longitude REAL,
 reporter TEXT NOT NULL,
 email TEXT NOT NULL,
 photo TEXT DEFAULT '',
 after_photo TEXT DEFAULT '',
 status TEXT DEFAULT 'Submitted',
 assignee TEXT DEFAULT '',
 response TEXT DEFAULT 'Your report has been received. The team will review it.',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS complaint_history (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 complaint_id INTEGER NOT NULL,
 status TEXT NOT NULL,
 note TEXT DEFAULT '',
 created_at TEXT NOT NULL,
 FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
);
`);
const upload = multer({
 storage: multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
   const ext = path.extname(file.originalname).toLowerCase();
   cb(null, `${Date.now()}-${Math.random().toString(16).slice(2)}${ext}`);
  }
 }),
 limits: { fileSize: 5 * 1024 * 1024 },
 fileFilter: (_req, file, cb) => {
  cb(null, ['image/jpeg','image/png','image/webp'].includes(file.mimetype));
 }
});
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadDir));
app.use(express.static(ROOT, { index: 'index.html' }));

function shape(row) {
 if (!row) return null;
 return {
  id: row.public_id, idNumber: row.id, category: row.category,
  description: row.description, landmark: row.landmark, priority: row.priority,
  address: row.address, latitude: row.latitude, longitude: row.longitude,
  reporter: row.reporter, email: row.email, photo: row.photo, afterPhoto: row.after_photo,
  status: row.status, assignee: row.assignee, response: row.response,
  createdAt: row.created_at, updatedAt: row.updated_at,
  history: db.prepare('SELECT status,note,created_at AS at FROM complaint_history WHERE complaint_id=? ORDER BY id').all(row.id)
 };
}
const getByPublicId = db.prepare('SELECT * FROM complaints WHERE public_id=?');
app.get('/api/health', (_req,res) => res.json({ok:true, service:'CleanCity API'}));
app.post('/api/complaints', upload.single('photo'), (req,res) => {
 try {
  const {category,description,landmark='',priority='Normal',address,latitude,longitude,reporter,email} = req.body;
  if (!category || !description || description.trim().length < 10 || !address || !reporter || !email || !req.file)
   return res.status(400).json({error:'Please complete all required fields and attach a JPG, PNG or WEBP photo (max 5 MB).'});
  const now = new Date().toISOString();
  const next = db.prepare("SELECT COALESCE(MAX(id),0)+1 AS n FROM complaints").get().n;
  const publicId = `GR-${new Date().getFullYear()}-${String(next).padStart(5,'0')}`;
  const photo = `/uploads/${req.file.filename}`;
  const info = db.prepare(`INSERT INTO complaints
   (public_id,category,description,landmark,priority,address,latitude,longitude,reporter,email,photo,created_at,updated_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(publicId,category,description.trim(),landmark,priority,address,
    latitude || null,longitude || null,reporter,email,photo,now,now);
  db.prepare('INSERT INTO complaint_history (complaint_id,status,note,created_at) VALUES (?,?,?,?)')
   .run(info.lastInsertRowid,'Submitted','Report received.',now);
  res.status(201).json({complaint:shape(getByPublicId.get(publicId))});
 } catch(err) { console.error(err); res.status(500).json({error:'Could not save complaint.'}); }
});
app.get('/api/complaints', (req,res) => {
 const rows = db.prepare('SELECT * FROM complaints ORDER BY id DESC').all();
 res.json({complaints:rows.map(shape)});
});
app.get('/api/complaints/:id', (req,res) => {
 const row = getByPublicId.get(req.params.id);
 if (!row) return res.status(404).json({error:'Complaint not found.'});
 res.json({complaint:shape(row)});
});
app.patch('/api/complaints/:id', upload.single('afterPhoto'), (req,res) => {
 const row = getByPublicId.get(req.params.id);
 if (!row) return res.status(404).json({error:'Complaint not found.'});
 const allowed = ['Submitted','Under Review','Assigned','In Progress','Resolved','Rejected','Reopened'];
 const status = req.body.status || row.status;
 if (!allowed.includes(status)) return res.status(400).json({error:'Invalid complaint status.'});
 const assignee = req.body.assignee ?? row.assignee;
 const response = req.body.response ?? row.response;
 const afterPhoto = req.file ? `/uploads/${req.file.filename}` : row.after_photo;
 const now = new Date().toISOString();
 db.prepare('UPDATE complaints SET status=?,assignee=?,response=?,after_photo=?,updated_at=? WHERE id=?')
  .run(status,assignee,response,afterPhoto,now,row.id);
 db.prepare('INSERT INTO complaint_history (complaint_id,status,note,created_at) VALUES (?,?,?,?)')
  .run(row.id,status,response,now);
 res.json({complaint:shape(getByPublicId.get(req.params.id))});
});
app.use((err,_req,res,_next) => {
 console.error(err);
 if (err instanceof multer.MulterError) return res.status(400).json({error:err.code==='LIMIT_FILE_SIZE'?'Image must be 5 MB or smaller.':err.message});
 res.status(500).json({error:'Unexpected server error.'});
});
app.listen(PORT,'0.0.0.0',() => console.log(`CleanCity running at http://localhost:${PORT}`));
