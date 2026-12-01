import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import type { Lead } from '@/payload-types'
import { sendCapiEvent } from './meta-capi'

/**
 * Sales funnel events for Meta Instant Form leads (Conversions API for CRM).
 *
 * Meta wants an event for every stage, starting with the raw lead. The names
 * differ from the website's Lead / QualifiedLead / DisqualifiedLead because both
 * share one dataset, and Meta asks for CRM events to be named apart.
 *
 * Reaching a stage implies the ones before it: a lead moved straight from
 * Contacted to Site Visited is also a qualified lead. Not a Fit, pending visits
 * and the early stages send nothing.
 */
export const CRM_STAGE_EVENTS = [
  'CRM_NewLead',
  'CRM_Qualified',
  'CRM_SiteVisited',
  'CRM_ClosedWon',
] as const
export const CRM_DISQUALIFIED_EVENT = 'CRM_Disqualified'

const stageOf = (status: Lead['status'] | undefined): number =>
  status === 'closed-won' ? 3 : status === 'site-visit' ? 2 : status === 'qualified' ? 1 : 0

/** `previous` is the stored record before this change; omit it for a new lead. */
export function crmEventsFor(
  status: Lead['status'],
  previous?: Pick<Lead, 'status' | 'capiEventName' | 'capiStatus'>,
): string[] {
  const stage = stageOf(status)
  const junk = status === 'junk'
  if (previous && !stage && !junk) return []

  // The delivery log holds the last event attempted. Events are sent in order
  // and stop at the first failure, so everything before that one was delivered.
  const last = previous?.capiEventName
  const delivered = Boolean(previous?.capiStatus?.startsWith('sent'))
  const logged = (CRM_STAGE_EVENTS as readonly string[]).indexOf(last ?? '')
  let reached = -1 // nothing sent under these names yet
  if (logged >= 0) {
    // The previous status also counts, in case a stale admin form saved an
    // older log value over a newer one.
    reached = delivered ? Math.max(logged, stageOf(previous?.status)) : logged - 1
  } else if (last === CRM_DISQUALIFIED_EVENT) {
    if (junk && delivered) return []
    reached = 0
  }

  const events: string[] = CRM_STAGE_EVENTS.slice(reached + 1, stage + 1)
  if (junk) events.push(CRM_DISQUALIFIED_EVENT)
  return events
}

export async function reportCrmFunnel(
  payload: Payload,
  lead: Lead,
  previous?: Lead,
): Promise<void> {
  let eventName: string | undefined
  let status = ''
  for (const name of crmEventsFor(lead.status, previous)) {
    const res = await sendCapiEvent({
      eventName: name,
      // Stable, so Meta can recognise a retry of an event it already received.
      eventId: `crm-${lead.metaLeadId}-${name}`,
      email: lead.email,
      phone: lead.phone,
      leadId: lead.metaLeadId,
      customData: {
        lead_status: lead.status,
        lead_source: lead.metaAdName || lead.source || 'meta-instant-form',
      },
    })
    eventName = name
    status = res.status
    if (!res.ok) break
  }
  if (!eventName) return

  // Only these columns. payload.update rewrites the whole record, and straight
  // after a lead arrives that could undo the notification log or a status change.
  await payload.db.drizzle.execute(sql`
    UPDATE leads SET capi_event_name = ${eventName}, capi_sent_at = NOW(), capi_status = ${status}
    WHERE id = ${lead.id}
  `)
}
