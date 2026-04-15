const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const { generatePdf, generateFilename } = require('../services/pdf');
const { uploadToOneDrive } = require('../services/onedrive');
const { sendNotification } = require('../services/email');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// POST /api/issues
router.post('/issues', upload.single('image'), async (req, res) => {
  try {
    const { room, notes, project, fitter, timestamp } = req.body;
    const imageBuffer = req.file ? req.file.buffer : null;
    const id = crypto.randomUUID();
    const metadata = { room, notes, project, fitter, timestamp };
    const warnings = [];

    if (!imageBuffer) {
      return res.status(400).json({ success: false, error: 'No image provided' });
    }

    // Generate PDF
    const pdfBuffer = await generatePdf(imageBuffer, metadata);
    const pdfFilename = generateFilename(metadata);

    // Upload to OneDrive
    let onedriveUrl = null;
    try {
      onedriveUrl = await uploadToOneDrive(pdfBuffer, pdfFilename, project || 'General');
    } catch (err) {
      console.error('OneDrive upload failed:', err.message);
      warnings.push('OneDrive upload failed: ' + err.message);
    }

    // Send email notification
    try {
      await sendNotification(metadata, pdfFilename, onedriveUrl);
    } catch (err) {
      console.error('Email notification failed:', err.message);
      warnings.push('Email notification failed: ' + err.message);
    }

    const response = { success: true, id, pdfFilename };
    if (warnings.length > 0) {
      response.warnings = warnings;
    }
    res.json(response);
  } catch (err) {
    console.error('Error processing issue:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/sync
router.post('/sync', async (req, res) => {
  try {
    const issues = req.body;

    if (!Array.isArray(issues)) {
      return res.status(400).json({ success: false, error: 'Expected an array of issues' });
    }

    const results = [];

    for (const issue of issues) {
      const id = crypto.randomUUID();
      try {
        const { image, room, notes, project, fitter, timestamp } = issue;
        const metadata = { room, notes, project, fitter, timestamp };

        // Decode base64 image
        const imageBuffer = Buffer.from(image, 'base64');

        // Generate PDF
        const pdfBuffer = await generatePdf(imageBuffer, metadata);
        const pdfFilename = generateFilename(metadata);

        // Upload to OneDrive
        let onedriveUrl = null;
        try {
          onedriveUrl = await uploadToOneDrive(pdfBuffer, pdfFilename, project || 'General');
        } catch (err) {
          console.error('OneDrive upload failed for synced issue:', err.message);
        }

        // Send email notification
        try {
          await sendNotification(metadata, pdfFilename, onedriveUrl);
        } catch (err) {
          console.error('Email notification failed for synced issue:', err.message);
        }

        results.push({ id, success: true, pdfFilename });
      } catch (err) {
        console.error('Error processing synced issue:', err.message);
        results.push({ id, success: false, error: err.message });
      }
    }

    res.json(results);
  } catch (err) {
    console.error('Error processing sync:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/issues/:id/status
router.get('/issues/:id/status', (req, res) => {
  res.json({ status: 'received' });
});

// GET /api/projects
router.get('/projects', (req, res) => {
  res.json([]);
});

module.exports = router;
