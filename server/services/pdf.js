const PDFDocument = require('pdfkit');

/**
 * Format a timestamp string into "YYYY-MM-DD h:mm A" format.
 */
function formatTimestamp(timestamp) {
  if (!timestamp) return 'N/A';
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) return timestamp;

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');

  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;

  return `${yyyy}-${mm}-${dd} ${hours}:${minutes} ${ampm}`;
}

/**
 * Sanitize a string for use in a filename.
 */
function sanitizeForFilename(str) {
  if (!str) return 'Unknown';
  return str.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').trim() || 'Unknown';
}

/**
 * Generate a filename from metadata.
 * Format: "YYYY-MM-DD_HHMMSS_RoomName.pdf"
 */
function generateFilename(metadata) {
  const date = metadata.timestamp ? new Date(metadata.timestamp) : new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');

  const room = sanitizeForFilename(metadata.room);

  return `${yyyy}-${mm}-${dd}_${hh}${min}${ss}_${room}.pdf`;
}

/**
 * Generate a PDF buffer from an image and metadata.
 * @param {Buffer} imageBuffer - The image data
 * @param {object} metadata - { room, notes, project, fitter, timestamp }
 * @returns {Promise<Buffer>}
 */
function generatePdf(imageBuffer, metadata) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'LETTER', margin: 36 });
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
      const maxImageHeight = doc.page.height * 0.65 - doc.page.margins.top;

      // Add the image at the top, fitting within page width and ~65% of page height
      if (imageBuffer) {
        doc.image(imageBuffer, doc.page.margins.left, doc.page.margins.top, {
          fit: [pageWidth, maxImageHeight],
          align: 'center',
          valign: 'top',
        });
      }

      // Move cursor below the image area
      const yAfterImage = doc.page.margins.top + maxImageHeight + 10;
      doc.y = yAfterImage;

      // Horizontal rule
      doc
        .moveTo(doc.page.margins.left, doc.y)
        .lineTo(doc.page.margins.left + pageWidth, doc.y)
        .strokeColor('#cccccc')
        .lineWidth(1)
        .stroke();

      doc.y += 12;

      // Text fields
      const labelFont = 'Helvetica-Bold';
      const valueFont = 'Helvetica';
      const fontSize = 12;
      const leftX = doc.page.margins.left;

      function addField(label, value) {
        doc.font(labelFont).fontSize(fontSize).text(label + ' ', leftX, doc.y, { continued: true });
        doc.font(valueFont).text(value || 'N/A');
        doc.moveDown(0.3);
      }

      addField('Project:', metadata.project);
      addField('Room:', metadata.room);
      addField('Fitter:', metadata.fitter);
      addField('Date:', formatTimestamp(metadata.timestamp));

      doc.moveDown(0.5);

      if (metadata.notes) {
        doc.font(labelFont).fontSize(fontSize).text('Notes: ', leftX, doc.y, { continued: true });
        doc.font(valueFont).text(metadata.notes);
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = { generatePdf, generateFilename };
