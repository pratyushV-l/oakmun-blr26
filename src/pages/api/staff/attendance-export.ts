import type { APIRoute } from 'astro';
import { isAdminRequest, json } from '../../../lib/attendance';
import { attendanceRoster } from '../../../lib/attendance-roster';

// Escape CSV delimiters and prevent spreadsheet apps from evaluating roster text as formulas.
function csvCell(value: string) {
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export const GET: APIRoute = async ({ request }) => {
  if (!isAdminRequest(request)) return json({ error: 'Admin sign-in required.' }, 401);
  const rows = ['Name,Email,Day 1,Day 2,Socials,Day 3'];
  try {
    for await (const delegate of attendanceRoster()) {
      const present = new Set(delegate.attendance.map(entry => entry.conference_day));
      rows.push([csvCell(delegate.name), csvCell(delegate.email), ...[1, 2, 4, 3].map(day => present.has(day) ? 'Yes' : '')].join(','));
    }
  } catch {
    return json({ error: 'Could not download the full attendance backup. Try again.' }, 503);
  }
  return new Response('\uFEFF' + rows.join('\r\n') + '\r\n', {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="oakmun-attendance-backup.csv"',
      'cache-control': 'no-store',
    },
  });
};
