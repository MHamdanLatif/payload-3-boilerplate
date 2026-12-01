import crypto from 'crypto'

/**
 * Meta Conversions API (server-side events).
 *
 * Env:
 *   META_CAPI_ACCESS_TOKEN     — CAPI access token (system user)
 *   META_PIXEL_ID              — pixel / dataset id (defaults to the public pixel)
 *   META_GRAPH_VERSION         — Graph version (default 'v27.0')
 *   META_CAPI_TEST_EVENT_CODE  — optional, to see events in Test Events
 *
 * User identifiers (phone/email) are SHA-256 hashed as Meta requires. `event_id`
 * is passed through so a server event dedupes against the browser Pixel event.
 * Best-effort: never throws, returns a status string for logging on the lead.
 */
const VERSION = process.env.META_GRAPH_VERSION || 'v27.0'
const PIXEL_ID =
  process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID || '1007386375371716'
const TIMEOUT_MS = 6000

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex')
const normEmail = (e: string) => e.trim().toLowerCase()
// Meta wants phone as digits with country code, no '+', spaces or leading zeros.
const normPhone = (p: string) => p.replace(/[^\d]/g, '').replace(/^0+/, '')

export function capiConfigured(): boolean {
  return Boolean(process.env.META_CAPI_ACCESS_TOKEN && PIXEL_ID)
}

export async function sendCapiEvent(opts: {
  eventName: string
  eventId?: string | null
  email?: string | null
  phone?: string | null
  fbc?: string | null
  fbp?: string | null
  fbclid?: string | null
  clientIp?: string | null
  userAgent?: string | null
  eventSourceUrl?: string | null
  /** Instant Form lead id. Turns the event into a CRM conversion-leads event. */
  leadId?: string | null
  customData?: Record<string, unknown>
}): Promise<{ ok: boolean; status: string }> {
  if (!capiConfigured()) return { ok: false, status: 'not-configured' }
  const token = process.env.META_CAPI_ACCESS_TOKEN as string

  const user_data: Record<string, unknown> = {}
  if (opts.email) user_data.em = [sha256(normEmail(opts.email))]
  // Form leads without a phone are stored as "Not provided", which has no digits.
  const phone = opts.phone ? normPhone(opts.phone) : ''
  if (phone) user_data.ph = [sha256(phone)]
  // Prefer a stored _fbc; otherwise synthesise it from the click id.
  let fbc = opts.fbc || undefined
  if (!fbc && opts.fbclid) fbc = `fb.1.${Date.now()}.${opts.fbclid}`
  if (fbc) user_data.fbc = fbc
  if (opts.fbp) user_data.fbp = opts.fbp
  if (opts.clientIp) user_data.client_ip_address = opts.clientIp
  if (opts.userAgent) user_data.client_user_agent = opts.userAgent

  // An Instant Form lead never visited the site. Meta's conversion-leads format
  // matches the CRM outcome to the form submission by lead_id instead, and
  // expects a system_generated event from a named CRM.
  const fromForm = Boolean(opts.leadId && /^\d+$/.test(opts.leadId))
  // lead_id is an int64 that can exceed Number.MAX_SAFE_INTEGER, so it is
  // spliced into the JSON as raw digits rather than through Number().
  const LEAD_ID_SLOT = '__lead_id__'
  if (fromForm) user_data.lead_id = LEAD_ID_SLOT

  const event: Record<string, unknown> = {
    event_name: opts.eventName,
    event_time: Math.floor(Date.now() / 1000),
    action_source: fromForm ? 'system_generated' : 'website',
    user_data,
  }
  if (opts.eventId) event.event_id = opts.eventId
  if (opts.eventSourceUrl) event.event_source_url = opts.eventSourceUrl
  const customData = fromForm
    ? { ...opts.customData, event_source: 'crm', lead_event_source: 'Lateef Properties CRM' }
    : opts.customData
  if (customData) event.custom_data = customData

  const payload: Record<string, unknown> = { data: [event] }
  if (process.env.META_CAPI_TEST_EVENT_CODE) {
    payload.test_event_code = process.env.META_CAPI_TEST_EVENT_CODE
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(
      `https://graph.facebook.com/${VERSION}/${PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: fromForm
          ? JSON.stringify(payload).replace(`"${LEAD_ID_SLOT}"`, opts.leadId as string)
          : JSON.stringify(payload),
        signal: controller.signal,
      },
    )
    const json = (await res.json().catch(() => ({}))) as {
      error?: { message?: string }
      events_received?: number
    }
    if (!res.ok) {
      const m = json?.error?.message || `${res.status} ${res.statusText}`
      console.warn('[capi] event failed:', m)
      return { ok: false, status: `error: ${String(m).slice(0, 180)}` }
    }
    return { ok: true, status: `sent (received ${json?.events_received ?? '?'})` }
  } catch (e) {
    const s = (e as Error).name === 'AbortError' ? 'timeout' : `error: ${(e as Error).message}`
    console.warn('[capi] event error:', s)
    return { ok: false, status: s }
  } finally {
    clearTimeout(timer)
  }
}
