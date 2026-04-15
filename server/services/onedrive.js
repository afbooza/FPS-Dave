const msal = require('@azure/msal-node');
const https = require('https');
const config = require('../config');

let msalClient = null;
let cachedToken = null;
let tokenExpiry = 0;

/**
 * Get or create the MSAL ConfidentialClientApplication.
 */
function getMsalClient() {
  if (!msalClient) {
    msalClient = new msal.ConfidentialClientApplication({
      auth: {
        clientId: config.azureClientId,
        clientSecret: config.azureClientSecret,
        authority: `https://login.microsoftonline.com/${config.azureTenantId}`,
      },
    });
  }
  return msalClient;
}

/**
 * Get an access token using client credentials flow.
 * Caches the token until near expiry.
 */
async function getAccessToken() {
  const now = Date.now();
  if (cachedToken && now < tokenExpiry - 60000) {
    return cachedToken;
  }

  try {
    const client = getMsalClient();
    const result = await client.acquireTokenByClientCredential({
      scopes: ['https://graph.microsoft.com/.default'],
    });

    if (!result || !result.accessToken) {
      throw new Error('Failed to acquire access token');
    }

    cachedToken = result.accessToken;
    // Token typically expires in 1 hour; cache for 55 minutes
    tokenExpiry = now + 55 * 60 * 1000;
    return cachedToken;
  } catch (err) {
    console.error('MSAL auth error:', err.message);
    throw new Error('Authentication failed: ' + err.message);
  }
}

/**
 * Return an object with the access token and helper for making Graph API calls.
 */
async function getGraphClient() {
  const accessToken = await getAccessToken();
  return { accessToken };
}

/**
 * Make an HTTPS request to the Microsoft Graph API.
 */
function graphRequest(method, path, accessToken, body) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'graph.microsoft.com',
      path: path,
      method: method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/octet-stream',
      },
    };

    if (body) {
      options.headers['Content-Length'] = body.length;
    }

    const req = https.request(options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const responseBody = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(JSON.parse(responseBody));
          } catch (e) {
            resolve(responseBody);
          }
        } else {
          reject(new Error(`Graph API error ${res.statusCode}: ${responseBody}`));
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(body);
    }
    req.end();
  });
}

/**
 * Upload a PDF to OneDrive via Microsoft Graph API.
 * @param {Buffer} pdfBuffer - The PDF file data
 * @param {string} filename - The filename for the PDF
 * @param {string} projectName - The project folder name
 * @returns {Promise<string>} The webUrl of the uploaded file
 */
async function uploadToOneDrive(pdfBuffer, filename, projectName) {
  const accessToken = await getAccessToken();
  const userEmail = encodeURIComponent(config.onedriveUserEmail);
  const folderPath = encodeURIComponent(`FPS Issues/${projectName}`);
  const encodedFilename = encodeURIComponent(filename);

  if (pdfBuffer.length <= 4 * 1024 * 1024) {
    // Simple upload for files up to 4MB
    const apiPath = `/v1.0/users/${userEmail}/drive/root:/${folderPath}/${encodedFilename}:/content`;
    const result = await graphRequest('PUT', apiPath, accessToken, pdfBuffer);
    return result.webUrl || null;
  } else {
    // Create upload session for larger files
    const sessionPath = `/v1.0/users/${userEmail}/drive/root:/${folderPath}/${encodedFilename}:/createUploadSession`;

    const sessionOptions = {
      hostname: 'graph.microsoft.com',
      path: sessionPath,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    };

    const session = await new Promise((resolve, reject) => {
      const req = https.request(sessionOptions, (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const body = Buffer.concat(chunks).toString('utf8');
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(JSON.parse(body));
          } else {
            reject(new Error(`Upload session error ${res.statusCode}: ${body}`));
          }
        });
      });
      req.on('error', reject);
      req.write(JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'rename' } }));
      req.end();
    });

    // Upload the full content to the session URL
    const uploadUrl = new URL(session.uploadUrl);
    const totalSize = pdfBuffer.length;

    const result = await new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: uploadUrl.hostname,
          path: uploadUrl.pathname + uploadUrl.search,
          method: 'PUT',
          headers: {
            'Content-Length': totalSize,
            'Content-Range': `bytes 0-${totalSize - 1}/${totalSize}`,
          },
        },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            const body = Buffer.concat(chunks).toString('utf8');
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(JSON.parse(body));
            } else {
              reject(new Error(`Upload error ${res.statusCode}: ${body}`));
            }
          });
        }
      );
      req.on('error', reject);
      req.write(pdfBuffer);
      req.end();
    });

    return result.webUrl || null;
  }
}

module.exports = { uploadToOneDrive, getGraphClient, getAccessToken };
