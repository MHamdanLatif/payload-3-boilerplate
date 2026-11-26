import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { ingestMetaLead, leadgenConfigured, parseWebhook, verifySignature } from '@/lib/meta-leadgen'

/**
 * Meta Lead Ads webhook. See src/lib/meta-leadgen.ts.
 *
 * GET  — the one-time subscription check Meta runs when the callback URL is
 *        saved: echo hub.challenge if hub.verify_token matches ours.
 * POST — a form was submitted. The body is trusted only after the signature
 *        check, and even then it carries just ids: the answers are fetched from
 *        the Graph API with our own token, so a forged body cannot invent a lead.
 *
 * A failed save answers 500 so Meta retries; the backup sync covers the rest.
 */
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams
  const expected = process.env.META_LEADGEN_VERIFY_TOKEN
  if (p.get('hub.mode') === 'subscribe' && expected && p.get('hub.verify_token') === expected) {
    return new Response(p.get('hub.challenge') ?? '', { status: 200, headers: { 'Content-Type': 'text/plain' } })
  }
  return new Response('Forbidden', { status: 403 })
}

export async function POST(req: Request) {
  if (!leadgenConfigured()) return NextResponse.json({ error: 'Not configured' }, { status: 503 })
  const raw = Buffer.from(await req.arrayBuffer())
  if (!verifySignature(raw, req.headers.get('x-hub-signature-256'), process.env.META_APP_SECRET as string)) {
    return NextResponse.json({ error: 'Bad signature' }, { status: 401 })
  }
  let body: unknown
  try {
    body = JSON.parse(raw.toString('utf8'))
  } catch {
    return NextResponse.json({ error: 'Bad JSON' }, { status: 400 })
  }

  const events = parseWebhook(body)
  if (!events.length) return NextResponse.json({ ok: true, received: 0 })

  const payload = await getPayload({ config })
  let failed = 0
  for (const { leadgenId } of events) {
    try {
      await ingestMetaLead(payload, leadgenId)
    } catch (e) {
      failed++
      payload.logger.error(`[meta-leadgen] could not save lead ${leadgenId}: ${(e as Error).message}`)
    }
  }
  return NextResponse.json({ ok: failed === 0, received: events.length, failed }, { status: failed ? 500 : 200 })
}
