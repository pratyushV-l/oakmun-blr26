# OAKMUN delegate QR and attendance

The public `/qr` page lets delegates retrieve a QR by registered email. The admin page is intentionally unlisted at `/qrcodeadmindashboard` and protected by an admin password. Authorized staff can add delegates by name and email, review the roster, download QR images, and scan check-ins on conference days 1–3. Existing random QR tokens continue to be stored as SHA-256 hashes; delegate-retrieved QRs use the registered email as their lookup value.

## One-time setup

1. Create a Supabase project and run `supabase/migrations/202610140001_attendance.sql` followed by `supabase/migrations/202612140001_attendance_socials.sql`. For an existing database, apply just the new migration before deploying the dashboard.
2. Add these server environment variables in the local environment and the Vercel project settings:

   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=...
   ADMIN_PASSWORD=...
   ADMIN_SESSION_SECRET=...
   GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/your-deployment-id/exec
   GOOGLE_SHEETS_WEBHOOK_SECRET=use-a-long-random-value
   ```

   Keep `SUPABASE_SERVICE_ROLE_KEY` and all four admin/token secrets server-only. Never use a `PUBLIC_` prefix for them.
3. Create a Google Sheet and an Apps Script web app using the script below. Set its `SHEET_NAME` and `SYNC_SECRET`, deploy it for anyone with the link, and copy its web-app URL into `GOOGLE_SHEETS_WEBHOOK_URL`. Set the same secret in `GOOGLE_SHEETS_WEBHOOK_SECRET`.
4. Open `/qrcodeadmindashboard`. Sign in with `oakmundagoat`, add delegates, and download each QR. Delegates can use `/qr` to retrieve their QR with their registered email. Use the attendance scanner on the admin page to check them in. Camera scanning requires HTTPS and browser camera permission. The scanner also accepts a QR image upload.

### Google Apps Script

```javascript
const SHEET_NAME = 'Delegates';
const SYNC_SECRET = 'replace-with-the-same-long-random-value';

function doPost(event) {
  const body = JSON.parse(event.postData.contents || '{}');
  if (body.secret !== SYNC_SECRET) return respond({ error: 'Unauthorized' });

  const dayLabel = { 1: 'Day 1', 2: 'Day 2', 3: 'Day 3', 4: 'Socials' }[body.day];
  if (!['upsert_delegate', 'delete_delegate', 'record_attendance'].includes(body.action) ||
      (body.action === 'record_attendance' && !dayLabel)) {
    return respond({ error: 'Invalid attendance request' });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return respond({ error: 'Sheet is busy. Retry this check-in.' });
  try {
    const { sheet, headers } = getSheet();
    let row = findEmailRow(sheet, body.email);
    if (body.action === 'delete_delegate') {
      if (row !== -1) sheet.deleteRow(row);
    } else {
      if (row === -1) {
        sheet.appendRow([body.name, body.email]);
        row = sheet.getLastRow();
      }
      if (dayLabel && body.action === 'record_attendance') {
        sheet.getRange(row, headers.indexOf(dayLabel) + 1).setValue(body.checkedInAt || new Date());
      }
    }
    SpreadsheetApp.flush();
    return respond({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function getSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getSheetByName(SHEET_NAME) || spreadsheet.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Name', 'Email', 'Day 1', 'Day 2', 'Socials', 'Day 3']);
  }
  const readHeaders = () => sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  let headers = readHeaders();
  if (/^[^\s@]+@[^\s@]+$/.test(headers[1])) {
    // The original roster has delegate records from row 1 and registration timestamps in G.
    sheet.insertRowBefore(1);
    sheet.getRange(1, 1, 1, 7).setValues([['Name', 'Email', 'Day 1', 'Day 2', 'Day 3', 'Socials', 'Registered']]);
    headers = readHeaders();
  }
  if (headers[0] !== 'Name' || headers[1] !== 'Email' ||
      !['Day 1', 'Day 2', 'Day 3'].every(label => headers.includes(label))) {
    throw new Error('Unexpected attendance sheet headers. Check the configured tab.');
  }
  if (!headers.includes('Socials')) {
    const registeredColumn = headers.indexOf('Registered') + 1;
    const socialsColumn = registeredColumn || headers.length + 1;
    if (registeredColumn) sheet.insertColumnBefore(registeredColumn);
    else if (socialsColumn > sheet.getMaxColumns()) sheet.insertColumnAfter(sheet.getMaxColumns());
    sheet.getRange(1, socialsColumn).setValue('Socials');
    headers = readHeaders();
  }
  const registeredColumn = headers.indexOf('Registered') + 1;
  if (registeredColumn && !sheet.isColumnHiddenByUser(registeredColumn)) {
    sheet.hideColumns(registeredColumn);
  }
  return { sheet, headers };
}

function findEmailRow(sheet, email) {
  const values = sheet.getRange(2, 2, Math.max(sheet.getLastRow() - 1, 1), 1).getValues();
  const index = values.findIndex((row) => String(row[0]).toLowerCase() === String(email).toLowerCase());
  return index === -1 ? -1 : index + 2;
}

function respond(body) {
  return ContentService.createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}
```

## Operations

- Redeploy the existing bound Apps Script as a new version of the same web app. Keep its current sheet name and secret. On first sync, a headerless Delegates tab gets a header row above its roster. Socials uses a separate column and the legacy Registered column is hidden. The existing Day 1–3 columns retain their positions, and all existing names, emails, timestamps, and attendance cells are preserved.
- Choose Day 1, Day 2, Socials, or Day 3, then scan a QR or search by name and select the matching email. Each delegate receives one database record per category. A repeated check-in reuses the original timestamp and retries Sheets sync.
- If check-in succeeds with a Sheets warning, retry the same category to repair the sync.
