const express = require('express');
const fs = require('fs');
const path = require('path');
const helmet = require('helmet');
const bodyParser = require('body-parser');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
const STORAGE_DIR = process.env.STORAGE_DIR || '/var/lib/json-server';
const LATEST_FILE = path.join(STORAGE_DIR, 'latest.json');

// Basic protections
app.use(helmet());

// Limit size to prevent huge uploads (adjust as needed)
app.use(bodyParser.json({ limit: '1mb' }));

// Rate limiter
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30 // max requests per minute per IP (tune if needed)
});
app.use(limiter);

// Ensure storage dir exists
if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true, mode: 0o750 });
}

// POST /upload
// Accepts JSON body; overwrites latest.json atomically.
app.post('/upload', async (req, res) => {
  try {
    const jsonBody = req.body;
    if (!jsonBody || typeof jsonBody !== 'object') {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }

    // Optional server-side validation placeholder (add if you need)
    // e.g. if (!jsonBody.hasOwnProperty('date')) return 400

    const tmpPath = LATEST_FILE + '.tmp';
    await fs.promises.writeFile(tmpPath, JSON.stringify(jsonBody, null, 2), { mode: 0o640 });
    // Atomic rename
    await fs.promises.rename(tmpPath, LATEST_FILE);

    return res.json({ ok: true, message: 'File saved as latest.json' });
  } catch (err) {
    console.error('Upload error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /download
// Returns the latest JSON (or 404 if missing)
app.get('/download', async (req, res) => {
  try {
    if (!fs.existsSync(LATEST_FILE)) {
      return res.status(404).json({ error: 'No file available' });
    }
    res.setHeader('Content-Disposition', 'attachment; filename="latest.json"');
    res.setHeader('Content-Type', 'application/json');
    fs.createReadStream(LATEST_FILE).pipe(res);
  } catch (err) {
    console.error('Download error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Small healthcheck
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`JSON server listening on port ${PORT}`);
});
