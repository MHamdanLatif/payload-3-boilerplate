import crypto from 'crypto'
import type { Payload } from 'payload'
import { reportCrmFunnel } from './meta-crm-funnel'

/**
 * Meta Instant Form (Lead Ads) leads, saved straight into the CRM.
 *
 * Meta posts a `leadgen` webhook to /api/meta/leadgen carrying only the lead's
 * id. We check the signature, ask the Graph API for the answers, and create the
 * lead through the Local API like any website enquiry. That is the whole point:
 * the same durable new-lead notification, uncontacted reminders, repeat-enquiry
 * flag and reports apply, because they all key off a committed lead record that
 * was not typed in by hand.
 *
 * A webhook can be missed (deploy in progress, Meta giving up after retries),
 * so `syncRecentMetaLeads` also walks the Page's forms on a timer and fills any
 * gap. `metaLeadId` is unique, so a lead arriving by both paths is saved once.
 *
 * Env:
 *   META_APP_SECRET           app secret; verifies X-Hub-Signature-256
 *   META_LEADGEN_VERIFY_TOKEN any string, typed into the webhook setup in Meta
 *   META_LEADGEN_PAGE_TOKEN   Page access token with leads_retrieval
 *   META_PAGE_ID              Page whose forms the backup sync walks
 *   META_GRAPH_VERSION        shared with CAPI (default v27.0)
 *   META_GRAPH_BASE           tests only: points the Graph calls at a stub
 */

const TIMEOUT_MS = 10_000
const graphBase = () =>
  `${(process.env.META_GRAPH_BASE || 'https://graph.facebook.com').replace(/\/$/, '')}/${process.env.META_GRAPH_VERSION || 'v27.0'}`

export function leadgenConfigured(): boolean {
  return Boolean(process.env.META_APP_SECRET && process.env.META_LEADGEN_PAGE_TOKEN)
}

/** Meta signs the exact request bytes with the app secret. */
export function verifySignature(raw: Buffer | string, header: string | null, secret: string): boolean {
  if (!secret || !header || !header.startsWith('sha256=')) return false
  const expected = crypto.createHmac('sha256', secret).update(raw).digest()
  const got = Buffer.from(header.slice(7), 'hex')
  return got.length === expected.length && crypto.timingSafeEqual(got, expected)
}

export type LeadgenEvent = { leadgenId: string; formId?: string; pageId?: string }

/** Lead ids from a webhook body. Anything that is not a Page leadgen change is ignored. */
export function parseWebhook(body: unknown): LeadgenEvent[] {
  const b = body as { object?: string; entry?: { id?: string; changes?: { field?: string; value?: Record<string, unknown> }[] }[] }
  if (!b || b.object !== 'page' || !Array.isArray(b.entry)) return []
  const out: LeadgenEvent[] = []
  for (const entry of b.entry) {
    for (const change of entry?.changes ?? []) {
      const v = change?.value
      if (change?.field !== 'leadgen' || !v) continue
      const leadgenId = v.leadgen_id != null ? String(v.leadgen_id) : ''
      if (!/^\d+$/.test(leadgenId)) continue
      out.push({
        leadgenId,
        formId: v.form_id != null ? String(v.form_id) : undefined,
        pageId: v.page_id != null ? String(v.page_id) : entry.id,
      })
    }
  }
  return out
}

export type GraphLead = {
  id: string
  created_time?: string
  field_data?: { name: string; values?: string[] }[]
  ad_id?: string
  ad_name?: string
  adset_name?: string
  campaign_name?: string
  form_id?: string
  platform?: string
  is_organic?: boolean
}

export type ProjectOption = {
  kind: 'featured' | 'marketed'
  id: number
  title: string
  slug?: string | null
  linkedProject?: number | null
}

const norm = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `

/**
 * A project named in free text, either the form's hidden `project` field
 * ("Tulip Comforts") or its name ("Tulip Comforts - Nov"). The longest
 * matching title wins, so "Saima Elite Enclave" beats a shorter "Saima Elite".
 * Featured projects win a tie, since they are what the CRM groups by.
 */
export function matchProject(formName: string | undefined, projects: ProjectOption[]): ProjectOption | null {
  if (!formName) return null
  const hay = norm(formName)
  let best: ProjectOption | null = null
  let bestLen = 0
  for (const p of projects) {
    for (const label of [p.title, p.slug]) {
      if (!label) continue
      const needle = norm(label)
      if (needle.trim().length < 3 || !hay.includes(needle)) continue
      const len = needle.length
      if (len > bestLen || (len === bestLen && best?.kind === 'marketed' && p.kind === 'featured')) {
        best = p
        bestLen = len
      }
    }
  }
  return best
}

const pretty = (key: string) => {
  const s = key.replace(/_/g, ' ').replace(/\s+/g, ' ').trim().replace(/\?$/, '')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const STANDARD = new Set(['full_name', 'first_name', 'last_name', 'phone_number', 'email'])

/** A hidden form field set to the project, e.g. project = Tulip Comforts. */
const PROJECT_FIELD = /^project([ _-]?name)?$/i

export function projectFieldValue(lead: GraphLead): string | undefined {
  const field = (lead.field_data ?? []).find((f) => f?.name && PROJECT_FIELD.test(f.name.trim()))
  return field?.values?.map((v) => String(v).trim()).find(Boolean) || undefined
}

/**
 * Which project a lead belongs to: the form's hidden `project` field first,
 * because it is set on purpose, then the form name. Unmatched → null; the lead
 * is still saved.
 */
export function resolveProject(lead: GraphLead, formName: string | undefined, projects: ProjectOption[]) {
  return matchProject(projectFieldValue(lead), projects) ?? matchProject(formName, projects)
}

/** Turn a Graph lead into CRM lead data. Pure, so it is unit-tested. */
export function mapLead(lead: GraphLead, formName: string | undefined, project: ProjectOption | null) {
  const answers: [string, string][] = []
  const get: Record<string, string> = {}
  for (const f of lead.field_data ?? []) {
    const value = (f.values ?? []).map((v) => String(v).trim()).filter(Boolean).join(', ')
    if (!f?.name || !value) continue
    get[f.name] = value
    // The project field is routing, not an answer. It is only noted when it
    // matched nothing, so a typo is visible on the lead.
    if (PROJECT_FIELD.test(f.name.trim()) && project) continue
    if (!STANDARD.has(f.name)) answers.push([f.name, value])
  }

  // Custom questions about budget or unit go to their own fields; the rest are
  // kept word for word in the notes.
  const take = (re: RegExp) => {
    const i = answers.findIndex(([k]) => re.test(k))
    return i === -1 ? undefined : answers.splice(i, 1)[0][1]
  }
  const budget = take(/budget|price|afford/i)
  const unit = take(/unit|bed|apartment|flat|size/i)

  const name =
    get.full_name || [get.first_name, get.last_name].filter(Boolean).join(' ') || 'Meta lead (no name given)'
  const platform =
    lead.platform === 'ig' ? 'instagram' : lead.platform === 'fb' ? 'facebook' : lead.platform || 'facebook'
  const at = lead.created_time ? new Date(lead.created_time) : null
  const touchAt = at && !Number.isNaN(at.getTime()) ? at.toISOString() : undefined

  const notes = [
    `Meta instant form${formName ? `: ${formName}` : ''}`,
    ...(lead.is_organic ? ['Submitted from the Page, not from an ad'] : []),
    ...answers.map(([k, v]) => `${pretty(k)}: ${v}`),
  ].join('\n')

  const touch = (prefix: 'firstTouch' | 'latestTouch') => ({
    [`${prefix}Source`]: platform,
    [`${prefix}Medium`]: 'instant-form',
    [`${prefix}Campaign`]: lead.campaign_name || undefined,
    [`${prefix}Term`]: lead.adset_name || undefined,
    [`${prefix}Content`]: lead.ad_name || undefined,
    [`${prefix}At`]: touchAt,
  })

  const projectFields: Record<string, unknown> = {}
  if (project) {
    projectFields.sourceName = project.title
    projectFields.sourceSlug = project.slug || undefined
    projectFields.brochureHeadline = project.title
    const featured = project.kind === 'featured' ? project.id : project.linkedProject
    if (project.kind === 'marketed') projectFields.marketedProject = project.id
    if (featured) {
      projectFields.acquiredProject = featured
      projectFields.currentInterestedProject = featured
    }
  }

  return {
    name,
    phone: get.phone_number || 'Not provided',
    email: get.email || undefined,
    budget,
    interestedUnitType: unit,
    notes,
    sourceKind: 'meta-ad',
    source: 'meta-instant-form',
    acquisitionSource: lead.is_organic ? undefined : 'meta-ads',
    metaLeadId: lead.id,
    metaAdName: lead.ad_name || undefined,
    ...touch('firstTouch'),
    ...touch('latestTouch'),
    ...projectFields,
  }
}

async function graph<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const token = process.env.META_LEADGEN_PAGE_TOKEN
  if (!token) throw new Error('META_LEADGEN_PAGE_TOKEN is not set')
  const url = path.startsWith('http') ? new URL(path) : new URL(`${graphBase()}/${path}`)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  if (!url.searchParams.has('access_token')) url.searchParams.set('access_token', token)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: controller.signal })
    const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } }
    if (!res.ok) throw new Error(`Graph ${res.status}: ${json?.error?.message || res.statusText}`.slice(0, 200))
    return json
  } finally {
    clearTimeout(timer)
  }
}

const LEAD_FIELDS =
  'id,created_time,field_data,ad_id,ad_name,adset_name,campaign_name,form_id,platform,is_organic'

// Short-lived, so renaming a form in Meta takes effect without a restart.
const FORM_NAME_TTL_MS = 10 * 60_000
const formNames = new Map<string, { name: string; at: number }>()
const rememberForm = (id: string, name: string) => formNames.set(id, { name, at: Date.now() })
async function formName(formId: string | undefined): Promise<string | undefined> {
  if (!formId) return undefined
  const cached = formNames.get(formId)
  if (cached && Date.now() - cached.at < FORM_NAME_TTL_MS) return cached.name
  try {
    const { name } = await graph<{ name?: string }>(formId, { fields: 'name' })
    if (name) rememberForm(formId, name)
    return name
  } catch {
    return undefined // the lead is still saved, just without a project
  }
}

async function projectOptions(payload: Payload): Promise<ProjectOption[]> {
  const [featured, marketed] = await Promise.all([
    payload.find({ collection: 'featured-projects', depth: 0, limit: 200, pagination: false, select: { title: true, slug: true } }),
    payload.find({ collection: 'marketed-projects', depth: 0, limit: 200, pagination: false, select: { title: true, slug: true, linkedProject: true } }),
  ])
  return [
    ...featured.docs.map((d) => ({ kind: 'featured' as const, id: d.id, title: d.title, slug: d.slug })),
    ...marketed.docs.map((d) => ({
      kind: 'marketed' as const,
      id: d.id,
      title: d.title,
      slug: d.slug,
      linkedProject: typeof d.linkedProject === 'object' ? d.linkedProject?.id ?? null : d.linkedProject ?? null,
    })),
  ]
}

async function alreadySaved(payload: Payload, leadgenId: string): Promise<boolean> {
  const res = await payload.find({
    collection: 'leads',
    where: { metaLeadId: { equals: leadgenId } },
    depth: 0,
    limit: 1,
    overrideAccess: true,
    select: { metaLeadId: true },
  })
  return res.docs.length > 0
}

const isUniqueViolation = (e: unknown) =>
  /unique|duplicate key|already (exists|in use)/i.test(String((e as Error)?.message || e)) ||
  (e as { cause?: { code?: string } })?.cause?.code === '23505'

/** Save one Meta lead. Safe to call repeatedly for the same id. */
export async function ingestMetaLead(
  payload: Payload,
  leadgenId: string,
): Promise<'created' | 'duplicate'> {
  if (await alreadySaved(payload, leadgenId)) return 'duplicate'
  const lead = await graph<GraphLead>(leadgenId, { fields: LEAD_FIELDS })
  const name = await formName(lead.form_id)
  const project = resolveProject(lead, name, await projectOptions(payload))
  try {
    const saved = await payload.create({
      collection: 'leads',
      data: mapLead({ ...lead, id: leadgenId }, name, project) as never,
      overrideAccess: true,
    })
    // After the save has committed, and detached: a slow Meta reply must not hold
    // up the webhook or make it retry.
    void reportCrmFunnel(payload, saved).catch((e) =>
      payload.logger.warn(`[meta-leadgen] CRM event failed: ${(e as Error).message}`),
    )
    return 'created'
  } catch (e) {
    // The webhook and the backup sync raced; the other one saved it.
    if (isUniqueViolation(e) && (await alreadySaved(payload, leadgenId))) return 'duplicate'
    throw e
  }
}

type Page<T> = { data?: T[]; paging?: { next?: string } }

async function* pages<T>(path: string, params: Record<string, string>) {
  let next: string | undefined
  let first = true
  for (let i = 0; i < 20 && (first || next); i++) {
    const page: Page<T> = first ? await graph<Page<T>>(path, params) : await graph<Page<T>>(next!)
    first = false
    yield* page.data ?? []
    next = page.paging?.next
  }
}

/**
 * Backup for missed webhooks: every lead the Page's forms received in the last
 * `hours`, saved if it is not in the CRM yet.
 */
export async function syncRecentMetaLeads(payload: Payload, hours = 48) {
  const pageId = process.env.META_PAGE_ID
  if (!leadgenConfigured() || !pageId) return { checked: 0, created: 0, failed: 0 }
  const since = Math.floor(Date.now() / 1000) - hours * 3600
  const filtering = JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: since }])
  let checked = 0
  let created = 0
  let failed = 0
  for await (const form of pages<{ id: string; name?: string }>(`${pageId}/leadgen_forms`, { fields: 'id,name', limit: '100' })) {
    if (form.name) rememberForm(form.id, form.name)
    for await (const lead of pages<{ id: string }>(`${form.id}/leads`, { fields: 'id', filtering, limit: '100' })) {
      checked++
      try {
        if ((await ingestMetaLead(payload, String(lead.id))) === 'created') created++
      } catch (e) {
        failed++
        payload.logger.warn(`[meta-leadgen] sync could not save lead: ${(e as Error).message}`)
      }
    }
  }
  if (created || failed) payload.logger.info(`[meta-leadgen] sync: ${created} saved, ${failed} failed, ${checked} checked`)
  return { checked, created, failed }
}

const SYNC_EVERY_MS = 10 * 60_000
const state = globalThis as typeof globalThis & { metaLeadgenTimer?: ReturnType<typeof setInterval> }

export function startMetaLeadSync(getPayloadInstance: () => Promise<Payload>) {
  if (state.metaLeadgenTimer || !leadgenConfigured() || !process.env.META_PAGE_ID) return
  let running = false
  const tick = async () => {
    if (running) return
    running = true
    try {
      await syncRecentMetaLeads(await getPayloadInstance())
    } catch (e) {
      console.error('[meta-leadgen] sync failed:', (e as Error).message)
    } finally {
      running = false
    }
  }
  state.metaLeadgenTimer = setInterval(() => void tick(), SYNC_EVERY_MS)
  state.metaLeadgenTimer.unref()
  setTimeout(() => void tick(), 60_000).unref()
}
