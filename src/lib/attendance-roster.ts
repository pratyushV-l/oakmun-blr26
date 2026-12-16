import { supabaseAdmin } from './attendance';

export async function* attendanceRoster() {
  const db = supabaseAdmin();
  let cursor: string | undefined;
  while (true) {
    const query = db.from('delegates')
      .select('id,name,email,attendance(conference_day)')
      .order('id')
      .limit(500);
    const { data, error } = await (cursor ? query.gt('id', cursor) : query);
    if (error) throw new Error('Could not load the attendance roster.');
    if (!data?.length) return;
    yield* data;
    cursor = data[data.length - 1].id;
  }
}
