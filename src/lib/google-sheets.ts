type SheetSyncResult = {
  ok: boolean;
  warning?: string;
  retryable?: boolean;
};

type SheetPayload = {
  action: 'upsert_delegate' | 'record_attendance' | 'delete_delegate';
  name: string;
  email: string;
  day?: number;
};

function sheetsConfig() {
  const astroEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  return {
    url: process.env.GOOGLE_SHEETS_WEBHOOK_URL ?? astroEnv?.GOOGLE_SHEETS_WEBHOOK_URL,
    secret: process.env.GOOGLE_SHEETS_WEBHOOK_SECRET ?? astroEnv?.GOOGLE_SHEETS_WEBHOOK_SECRET,
  };
}

export async function syncToGoogleSheets(payload: SheetPayload): Promise<SheetSyncResult> {
  const config = sheetsConfig();
  if (!config.url || !config.secret) {
    return { ok: false, warning: 'Google Sheets sync is not configured.' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // Older Apps Script deployments read checkedInAt as the cell value.
      body: JSON.stringify({
        ...payload,
        ...(payload.action === 'record_attendance' ? { checkedInAt: 'Yes' } : {}),
        secret: config.secret,
      }),
      signal: controller.signal,
    });
    if (!response.ok) return { ok: false, retryable: response.status === 429 || response.status >= 500, warning: `Google Sheets sync failed with status ${response.status}.` };
    const result = await response.json() as { ok?: boolean; error?: string };
    if (!result.ok) return {
      ok: false,
      retryable: result.error === 'Sheet is busy. Retry this check-in.',
      warning: `Google Sheets sync was rejected${result.error ? `: ${result.error}` : '.'}`,
    };
    return { ok: true };
  } catch (error) {
    console.error('Google Sheets sync failed.', error);
    return { ok: false, retryable: true, warning: error instanceof DOMException && error.name === 'AbortError' ? 'Google Sheets sync timed out after 15 seconds.' : 'Google Sheets sync could not be reached.' };
  } finally {
    clearTimeout(timeout);
  }
}
