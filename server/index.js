const express = require('express');
const path = require('path');
const fs = require('fs');
const config = require('./config');
const issuesRouter = require('./routes/issues');

const app = express();

// Serve static files from ../public
app.use(express.static(path.join(__dirname, '..', 'public')));

// Parse JSON bodies with 50mb limit for images
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API routes
app.use('/api', issuesRouter);

// Create uploads/ directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

app.listen(config.port, () => {
  console.log(`FPS Field Issues server running on port ${config.port}`);
});
