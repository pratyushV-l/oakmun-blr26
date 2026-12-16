import type { APIRoute } from 'astro';
import { hashToken, isAdminRequest, json, supabaseAdmin } from '../../../lib/attendance';
import { syncToGoogleSheets } from '../../../lib/google-sheets';

export const GET: APIRoute = async ({ request, url }) => {
  if (!isAdminRequest(request)) return json({ error: 'Admin sign-in required.' }, 401);
  const name = url.searchParams.get('name')?.trim() ?? '';
  if (name.length < 2 || name.length > 120) return json({ delegates: [] });
  const pattern = name.replace(/[\\%_*]/g, character => '\\' + character);
  const { data, error } = await supabaseAdmin().from('delegates')
    .select('id,name,email').ilike('name', '%' + pattern + '%').order('name').order('id').limit(25);
  if (error) return json({ error: 'Could not search for delegates. Please try again.' }, 503);
  return json({ delegates: data });
};

export const POST: APIRoute = async ({ request }) => {
  if (!isAdminRequest(request)) return json({ error: 'Admin sign-in required.' }, 401);
  try {
    const { token: rawToken, delegateId, day, preview, streamResult } = await request.json();
    const token = typeof rawToken === 'string' ? rawToken.trim() : '';
    const session = Number(day);
    const hasToken = token.length > 0;
    const hasDelegateId = typeof delegateId === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(delegateId);
    if (hasToken === hasDelegateId || ![1, 2, 3, 4].includes(session)) return json({ error: 'Select a valid delegate and attendance category.' }, 400);
    const db = supabaseAdmin();
    const lookup = db.from('delegates').select('id,name,email');
    const { data: delegate, error: lookupError } = await (hasDelegateId
      ? lookup.eq('id', delegateId)
      : /^email:/i.test(token)
        ? lookup.eq('email', token.slice(6).trim().toLowerCase())
        : lookup.eq('qr_token_hash', hashToken(token))).maybeSingle();
    if (lookupError) return json({ error: 'Could not look up the delegate. Please try again.' }, 503);
    if (!delegate) return json({ error: 'Delegate could not be found. Check the name or QR code.' }, 404);

    if (preview === true) return json({ delegate: { name: delegate.name, email: delegate.email } });

    const { data: checkIn, error } = await db.from('attendance')
      .upsert({ delegate_id: delegate.id, conference_day: session, checked_in_by: hasDelegateId ? 'name_search' : 'qr' },
        { onConflict: 'delegate_id,conference_day', ignoreDuplicates: true })
      .select('checked_in_at').maybeSingle();
    if (error) return json({ error: 'Could not record attendance. Please try again.' }, 500);
    const existing = checkIn ? null : await db.from('attendance').select('checked_in_at')
      .eq('delegate_id', delegate.id).eq('conference_day', session).single();
    const checkedInAt = checkIn?.checked_in_at ?? existing?.data?.checked_in_at;
    if (!checkedInAt) return json({ error: 'Could not verify attendance. Please try again.' }, 500);
    const result = { status: checkIn ? 'checked_in' : 'already_checked_in', delegate: { name: delegate.name, email: delegate.email }, checkedInAt };
    const sheetAttendance = {
      action: 'record_attendance' as const,
      name: delegate.name,
      email: delegate.email,
      day: session,
    };
    const syncAttendance = async () => {
      const first = await syncToGoogleSheets(sheetAttendance);
      if (!first.retryable) return first;
      await new Promise(resolve => setTimeout(resolve, 350));
      return syncToGoogleSheets(sheetAttendance);
    };
    if (streamResult === true) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(encoder.encode(JSON.stringify(result) + '\n'));
          const sync = await syncAttendance();
          controller.enqueue(encoder.encode(JSON.stringify({ syncWarning: sync.warning }) + '\n'));
          controller.close();
        },
      });
      return new Response(stream, { headers: {
        'content-type': 'application/x-ndjson; charset=utf-8',
        'cache-control': 'no-store',
      } });
    }
    const sync = await syncAttendance();
    return json({ ...result, syncWarning: sync.warning });
  } catch {
    return json({ error: 'The attendance service is not configured yet.' }, 503);
  }
};
