import type { APIRoute } from 'astro';
import { isAdminRequest, json } from '../../../lib/attendance';
import { attendanceRoster } from '../../../lib/attendance-roster';
import { syncToGoogleSheets } from '../../../lib/google-sheets';

export const POST: APIRoute = async ({ request }) => {
  if (!isAdminRequest(request)) return json({ error: 'Admin sign-in required.' }, 401);
  let synced = 0;
  try {
    for await (const delegate of attendanceRoster()) {
      const result = await syncToGoogleSheets({ action: 'upsert_delegate', name: delegate.name, email: delegate.email });
      if (!result.ok) return json({ error: result.warning ?? 'Google Sheets sync failed.', synced }, 502);
      for (const attendance of delegate.attendance ?? []) {
        const attendanceResult = await syncToGoogleSheets({
          action: 'record_attendance',
          name: delegate.name,
          email: delegate.email,
          day: attendance.conference_day,
        });
        if (!attendanceResult.ok) return json({ error: attendanceResult.warning ?? 'Google Sheets attendance sync failed.', synced }, 502);
      }
      synced += 1;
    }
  } catch {
    return json({ error: 'Could not load delegates to sync.', synced }, 503);
  }
  return json({ ok: true, synced });
};
