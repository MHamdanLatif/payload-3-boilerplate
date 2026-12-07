import crypto from 'node:crypto'
import type { Lead } from '@/payload-types'
import { STATUS_LABELS, statusLabel } from './lead-status'
import { channelLabel, channelOf, metaPath, projectKeyLabel, sourceSummary } from './lead-report-groups'
import { pktDateTime } from './lead-report'

/**
 * Read-only lead view for the Claude Desktop MCP bridge (tools/crm-mcp).
 *
 * The point is ad optimisation: which campaign / ad set / ad produced leads
 * that qualified, visited and closed. That needs outcomes and attribution, not
 * identities, so names, phone numbers, emails, IPs and the Meta cookie values
 * are never included. Conversation notes are opt-in and have phone-like
 * numbers masked, because agents paste numbers into them.
 */

/** Bearer token check. Hashing first makes the compare constant-time at any length. */
export function insightsTokenOk(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 32 || !header?.startsWith('Bearer ')) return false
  const digest = (s: string) => crypto.createHash('sha256').update(s).digest()
  return crypto.timingSafeEqual(digest(header.slice(7).trim()), digest(secret))
}

/** Any run of 9+ digits (spaces, dashes, a leading +) is treated as a phone number. */
export const maskNumbers = (text: string) => text.replace(/\+?\d[\d\s-]{7,}\d/g, '[number]')

export type InsightContext = {
  projectKey: string
  projects: { id: number; title: string; slug?: string | null }[]
  opens: number
  dwellMs: number
  includeNotes: boolean
}

export function insightRow(l: Lead, ctx: InsightContext) {
  const channel = channelOf(l)
  const meta = channel === 'meta' ? metaPath(l) : null
  const notes = ctx.includeNotes
    ? maskNumbers([l.conversationNotes, l.notes].map((n) => (n ?? '').trim()).filter(Boolean).join('\n\n'))
    : undefined
  return {
    id: l.id,
    status: l.status ?? 'unqualified',
    statusLabel: statusLabel(l.status),
    reasonNotProceeding: l.unqualifiedReason || null,
    project: projectKeyLabel(ctx.projectKey, ctx.projects),
    channel: channelLabel(channel),
    source: sourceSummary(l),
    metaCampaign: meta?.campaign ?? null,
    metaAdSet: meta?.adSet ?? null,
    metaAd: meta?.ad ?? null,
    metaLeadId: l.metaLeadId || null,
    acquisitionSource: l.acquisitionSource || null,
    conversionSurface: l.conversionSurface || null,
    landingPage: l.firstTouchLandingPath || null,
    interestedUnit: l.interestedUnitType || null,
    propertyType: l.propertyType || null,
    budget: l.budget || null,
    createdPkt: pktDateTime(l.createdAt),
    lastUpdatedPkt: pktDateTime(l.updatedAt),
    brochureSentPkt: l.brochureSentAt ? pktDateTime(l.brochureSentAt) : null,
    brochureOpenedPkt: l.brochureOpenedAt ? pktDateTime(l.brochureOpenedAt) : null,
    brochureOpens: ctx.opens,
    brochureSeconds: Math.round(ctx.dwellMs / 1000),
    metaEventSent: l.capiEventName || null,
    ...(notes !== undefined ? { notes: notes || null } : {}),
  }
}

export type InsightRow = ReturnType<typeof insightRow>

/** Sent with every response so Claude reads statuses the way the business does. */
export const STATUS_GUIDE = {
  labels: STATUS_LABELS,
  pipeline:
    'New → Contacted → Brochure Not Opened / Engaged → Qualified → Site visit Pending → Site Visited → Closed Won. Not a Fit and Invalid / Junk end a lead.',
  counting:
    'Counts are cumulative: a Closed Won lead also counts as qualified and as a site visit. "contacted" is every lead no longer New.',
  meta: 'Meta receives QualifiedLead once when a lead reaches Qualified, Site Visited or Closed Won, and DisqualifiedLead for Invalid / Junk. Not a Fit sends nothing.',
  automatic:
    'Brochure Not Opened and Engaged are set automatically when the brochure is sent and opened, so they say little about lead quality. Every other status is set by hand after a call.',
  history:
    'Only the current status is stored, not the date it changed. lastUpdatedPkt is the last edit of any field.',
}
