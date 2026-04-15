const https = require('https');
const config = require('../config');
const { getAccessToken } = require('./onedrive');

/**
 * Send an email notification about a new field issue via Microsoft Graph API.
 * @param {object} metadata - { room, notes, project, fitter, timestamp }
 * @param {string} pdfFilename - The PDF filename
 * @param {string|null} onedriveUrl - The OneDrive URL of the uploaded file
 */
async function sendNotification(metadata, pdfFilename, onedriveUrl) {
  if (!config.notificationEmail) {
    console.warn('No notification email configured, skipping email send');
    return;
  }

  try {
    const accessToken = await getAccessToken();
    const userEmail = encodeURIComponent(config.onedriveUserEmail);

    const formattedDate = metadata.timestamp
      ? new Date(metadata.timestamp).toLocaleString()
      : 'N/A';

    const linkHtml = onedriveUrl
      ? `<p><a href="${onedriveUrl}">View PDF on OneDrive</a></p>`
      : '<p><em>OneDrive link not available</em></p>';

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px;">
        <h2 style="color: #333;">FPS Field Issue Report</h2>
        <table style="border-collapse: collapse; width: 100%;">
          <tr>
            <td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Project</td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${metadata.project || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Room</td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${metadata.room || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Fitter</td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${metadata.fitter || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Date</td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${formattedDate}</td>
          </tr>
          ${metadata.notes ? `
          <tr>
            <td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Notes</td>
            <td style="padding: 8px; border-bottom: 1px solid #eee;">${metadata.notes}</td>
          </tr>
          ` : ''}
        </table>
        ${linkHtml}
        <p style="color: #999; font-size: 12px;">File: ${pdfFilename}</p>
      </div>
    `.trim();

    const subject = `FPS Issue — ${metadata.room || 'Unknown Room'} — ${metadata.project || 'Unknown Project'}`;

    const mailPayload = {
      message: {
        subject: subject,
        body: {
          contentType: 'HTML',
          content: htmlBody,
        },
        toRecipients: [
          {
            emailAddress: {
              address: config.notificationEmail,
            },
          },
        ],
      },
      saveToSentItems: false,
    };

    const payloadJson = JSON.stringify(mailPayload);

    const result = await new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: 'graph.microsoft.com',
          path: `/v1.0/users/${userEmail}/sendMail`,
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payloadJson),
          },
        },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            const body = Buffer.concat(chunks).toString('utf8');
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ success: true });
            } else {
              reject(new Error(`Send mail error ${res.statusCode}: ${body}`));
            }
          });
        }
      );

      req.on('error', reject);
      req.write(payloadJson);
      req.end();
    });

    console.log('Notification email sent successfully');
    return result;
  } catch (err) {
    console.error('Failed to send notification email:', err.message);
    throw err;
  }
}

module.exports = { sendNotification };
