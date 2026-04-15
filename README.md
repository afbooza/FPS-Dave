# FPS Field Issues

A Progressive Web App (PWA) for fitters to photograph job-site issues, mark them up, add room/notes, and sync to OneDrive as PDFs. Built for iPad use in the field — works offline in underground parking ramps and auto-syncs when connectivity returns.

## How It Works

1. **Snap** — Open the app on your iPad, point at the issue, tap the big red SNAP button
2. **Mark up** — Draw on the photo with your finger (red, yellow, or blue ink) to highlight the problem
3. **Add details** — Enter the room name/number and optional notes (voice input supported)
4. **Done** — Issue saves locally to the iPad. If online, it syncs automatically
5. **PDF appears in OneDrive** — A formatted PDF with the marked-up photo, room, fitter name, date, and notes lands in `FPS Issues/{ProjectName}/`
6. **Email notification** — Manager gets an email with the issue details and a link to the PDF

### Offline Support

The app caches itself for offline use via a Service Worker. Issues are stored in IndexedDB on the iPad. When connectivity returns, pending issues auto-sync to the server every 30 seconds. You can also tap "Sync Now" from the issues list.

## Running Locally

```bash
npm install
npm start
```

Open `http://localhost:3000` on your iPad (must be on the same network). In Safari, tap Share > Add to Home Screen to install as a standalone app.

For development with auto-restart on file changes:

```bash
npm run dev
```

## Project Structure

```
├── server/
│   ├── index.js              # Express server
│   ├── config.js             # Environment config (.env loader)
│   ├── routes/
│   │   └── issues.js         # POST /api/issues, POST /api/sync
│   └── services/
│       ├── pdf.js            # PDF generation (PDFKit)
│       ├── onedrive.js       # OneDrive upload (Microsoft Graph API)
│       └── email.js          # Email notification (Microsoft Graph API)
├── public/                   # PWA frontend (served by Express)
│   ├── index.html            # Single-page app (5 screens)
│   ├── manifest.json         # PWA manifest
│   ├── sw.js                 # Service Worker
│   ├── css/app.css           # Styles (large touch targets, high contrast)
│   └── js/
│       ├── app.js            # Main controller, screen routing, settings
│       ├── camera.js         # Camera capture (rear camera)
│       ├── markup.js         # Canvas drawing (freehand markup)
│       ├── storage.js        # IndexedDB wrapper (offline storage)
│       └── sync.js           # Auto-sync logic
├── .env                      # Microsoft credentials (not committed)
└── package.json
```

## App Screens

| Screen | Purpose |
|--------|---------|
| **Settings** | Set fitter name, add/edit projects (number + name), server URL |
| **Camera** | Live rear-camera viewfinder with SNAP button |
| **Markup** | Draw on captured photo (red/yellow/blue, undo, clear) |
| **Details** | Enter room name + notes (with voice-to-text mic buttons) |
| **Issues List** | View all saved issues with sync status, Sync Now button |

## API Endpoints

| Method | Route | Purpose |
|--------|-------|---------|
| POST | `/api/issues` | Receive issue (multipart: image + metadata), generate PDF, upload to OneDrive, send email |
| POST | `/api/sync` | Batch sync (array of issues with base64 images) |
| GET | `/api/issues/:id/status` | Check issue status |
| GET | `/api/projects` | List projects (placeholder) |

---

## Pending Tasks

### 1. Azure App Registration (Required for OneDrive + Email)

The app uses Microsoft Graph API to upload PDFs to OneDrive and send email notifications. You need to register an app in Azure AD:

1. Go to [Azure Portal](https://portal.azure.com) > Azure Active Directory > App registrations > New registration
2. Name: `FPS Field Issues`
3. Supported account types: Single tenant
4. After creation, note the **Application (client) ID** and **Directory (tenant) ID**
5. Go to Certificates & secrets > New client secret — copy the **secret value**
6. Go to API permissions > Add permission > Microsoft Graph > Application permissions:
   - `Files.ReadWrite.All` (for OneDrive upload)
   - `Mail.Send` (for email notifications)
   - `User.Read.All` (to access user's drive)
7. Click "Grant admin consent" for your organization
8. Fill in `.env`:

```env
AZURE_CLIENT_ID=your-client-id
AZURE_CLIENT_SECRET=your-client-secret
AZURE_TENANT_ID=your-tenant-id
ONEDRIVE_USER_EMAIL=dave@yourcompany.com
NOTIFICATION_EMAIL=manager@yourcompany.com
```

### 2. Hosting / Deployment

The server needs to be hosted somewhere accessible from the iPad on job sites. Options:

- **Railway** — Simple Node.js hosting, free tier, `railway up` to deploy
- **Azure App Service** — Natural fit since you're already using Microsoft services
- **Render** — Free tier Node.js hosting
- **VPS (DigitalOcean, Linode)** — Full control, ~$5/month
- **Self-hosted** — Run on a machine at the office with a static IP or dynamic DNS

Whichever you choose:
- Set environment variables (from `.env`) in the hosting platform's config
- The app must be served over **HTTPS** for camera access and Service Worker to work (most platforms handle this automatically)

### 3. HTTPS Certificate

The PWA requires HTTPS for:
- Camera access (`getUserMedia`)
- Service Worker registration
- Add to Home Screen / PWA install

Most hosting platforms (Railway, Azure, Render) provide HTTPS automatically. If self-hosting, use Let's Encrypt / Certbot.

Localhost is exempt — `http://localhost:3000` works fine for testing.

### 4. PWA Icons

The current icons are placeholder SVGs. For a polished home screen icon:
- Create a 512x512 PNG icon (the FPS logo or a camera icon)
- Save as `public/icons/icon-192.png` and `public/icons/icon-512.png`
- Update `manifest.json` and `index.html` to reference the PNG files

### 5. OneDrive Folder Structure

The app uploads PDFs to: `FPS Issues/{ProjectName}/YYYY-MM-DD_HHMMSS_RoomName.pdf`

Make sure the OneDrive user account (specified in `ONEDRIVE_USER_EMAIL`) exists and has enough storage. The folder structure is created automatically on first upload.

### 6. Optional Enhancements (Future)

- **Delete issues** — Swipe-to-delete on the issues list (storage supports it, UI not wired up yet)
- **Issue detail view** — Tap an issue card to see full photo + notes
- **Project sync from server** — `GET /api/projects` currently returns `[]`; could be populated from a database or config file
- **Multiple photos per issue** — Currently one photo per issue
- **PDF preview** — Show generated PDF before syncing
- **Retry indicator** — Visual feedback during sync (spinner on cards)
- **Data export** — CSV/Excel export of all issues for a project
- **User authentication** — Currently open; add basic auth or PIN if needed

## Tech Stack

- **Frontend**: Vanilla HTML/CSS/JS (no framework), Service Worker, IndexedDB, Canvas API, Web Speech API
- **Backend**: Node.js, Express, PDFKit, Microsoft Graph API, MSAL
- **Storage**: IndexedDB (client-side offline), OneDrive (cloud PDFs)
