#!/usr/bin/env node
/**
 * Lateef CRM - MCP server for Claude Desktop (read-only).
 *
 * Gives Claude lead OUTCOMES (status, reason, project, Meta campaign / ad set /
 * ad, brochure engagement) so it can judge ads by what leads became, not just
 * how many arrived. It reads GET /api/crm/insights on the live site; nothing
 * here can change a lead. No names, phones or emails are ever returned.
 *
 * Plain Node 18+, no dependencies: MCP over stdio is newline-delimited
 * JSON-RPC, small enough that the SDK would be the larger part of this file.
 *
 * Env:
 *   CRM_INSIGHTS_URL    e.g. https://<your-domain>/api/crm/insights
 *   CRM_INSIGHTS_TOKEN  same value as CRM_INSIGHTS_TOKEN on Railway
 *
 * Setup: see tools/crm-mcp/README.md.
 */
import { createInterface } from 'node:readline'

const URL_BASE = process.env.CRM_INSIGHTS_URL
const TOKEN = process.env.CRM_INSIGHTS_TOKEN
const log = (...a) => console.error('[lateef-crm]', ...a) // stdout is the protocol channel

// ── Data access ──────────────────────────────────────────────────────────

const FILTER_KEYS = ['period', 'from', 'to', 'status', 'project', 'channel']

async function fetchInsights(args = {}, { notes = false } = {}) {
  if (!URL_BASE || !TOKEN) throw new Error('CRM_INSIGHTS_URL and CRM_INSIGHTS_TOKEN must be set in the Claude Desktop config.')
  const url = new URL(URL_BASE)
  for (const k of FILTER_KEYS) if (args[k]) url.searchParams.set(k, String(args[k]))
  if (notes) url.searchParams.set('notes', '1')
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(30_000),
  })
  if (res.status === 401) throw new Error('The CRM rejected the token. Check CRM_INSIGHTS_TOKEN matches Railway.')
  if (res.status === 404) throw new Error('Insights endpoint not found: CRM_INSIGHTS_TOKEN is not set on Railway, or the URL is wrong.')
  if (!res.ok) throw new Error(`CRM returned HTTP ${res.status}.`)
  return res.json()
}

// ── Tools ────────────────────────────────────────────────────────────────

const filterProps = {
  period: {
    type: 'string',
    enum: ['today', 'yesterday', '7d', 'week', 'month', 'last-month', 'all'],
    description: 'Preset period in Pakistan time. Omit and pass from/to for custom dates. Default: all.',
  },
  from: { type: 'string', description: 'Custom start date, YYYY-MM-DD (PKT). Use instead of period.' },
  to: { type: 'string', description: 'Custom end date, YYYY-MM-DD (PKT), inclusive.' },
  status: {
    type: 'string',
    enum: ['unqualified', 'contacted', 'details-sent', 'engaged', 'qualified', 'site-visit-pending', 'site-visit', 'closed-won', 'not-a-fit', 'junk'],
    description: 'Only leads currently at this exact status. "unqualified" is the New status.',
  },
  project: {
    type: 'string',
    description: 'Project key from filterOptions.projects in crm_pipeline_summary, e.g. "p:12", "general" or "other".',
  },
  channel: { type: 'string', enum: ['meta', 'google', 'referral', 'whatsapp', 'other'], description: 'Acquisition channel.' },
}

const TOOLS = [
  {
    name: 'crm_pipeline_summary',
    description:
      'Lead pipeline from the Lateef Properties CRM: totals (leads, contacted, qualified, site visits, closed won, junk, brochure opens), a by-project table, and a by-source tree that breaks Meta down into campaign > ad set > ad, with qualified counts at every level. Also returns the status definitions and the valid project keys. Start here.',
    inputSchema: { type: 'object', properties: filterProps, additionalProperties: false },
    async run(args) {
      const d = await fetchInsights(args)
      const { leads, ...rest } = d
      return rest
    },
  },
  {
    name: 'crm_meta_ad_outcomes',
    description:
      'Meta ads only, grouped by ad: for each campaign / ad set / ad, how many leads it produced, how many are at each status, how many reached qualified or beyond, and the written reasons for every Not a Fit and Invalid / Junk lead. Ad names match what Meta Ads Manager shows, so combine this with Meta spend data to judge cost per qualified lead.',
    inputSchema: {
      type: 'object',
      properties: { period: filterProps.period, from: filterProps.from, to: filterProps.to, project: filterProps.project },
      additionalProperties: false,
    },
    async run(args) {
      const d = await fetchInsights({ ...args, channel: 'meta' })
      const QUALIFIED = new Set(['qualified', 'site-visit-pending', 'site-visit', 'closed-won'])
      const groups = new Map()
      for (const l of d.leads) {
        const key = `${l.metaCampaign}\u0000${l.metaAdSet}\u0000${l.metaAd}`
        let g = groups.get(key)
        if (!g) {
          g = { campaign: l.metaCampaign, adSet: l.metaAdSet, ad: l.metaAd, leads: 0, qualifiedOrBeyond: 0, byStatus: {}, projects: {}, rejected: [] }
          groups.set(key, g)
        }
        g.leads++
        if (QUALIFIED.has(l.status)) g.qualifiedOrBeyond++
        g.byStatus[l.statusLabel] = (g.byStatus[l.statusLabel] ?? 0) + 1
        g.projects[l.project] = (g.projects[l.project] ?? 0) + 1
        if (l.status === 'not-a-fit' || l.status === 'junk')
          g.rejected.push({ status: l.statusLabel, reason: l.reasonNotProceeding, budget: l.budget, unit: l.interestedUnit, created: l.createdPkt })
      }
      return {
        period: d.period,
        note: 'qualifiedOrBeyond counts Qualified, Site visit Pending, Site Visited and Closed Won. Leads still New or Contacted have not been judged yet; weigh recent leads accordingly.',
        statusGuide: d.statusGuide,
        ads: [...groups.values()].sort((a, b) => b.leads - a.leads),
      }
    },
  },
  {
    name: 'crm_list_leads',
    description:
      'Individual leads (no names, phones or emails): status, reason not proceeding, project, channel, Meta campaign/ad set/ad and Meta lead ID, budget, unit interest, landing page, brochure opens and time spent, created/updated times in PKT. Set include_notes to add the sales conversation notes (phone numbers masked) when you need the reasons behind outcomes.',
    inputSchema: {
      type: 'object',
      properties: {
        ...filterProps,
        include_notes: { type: 'boolean', description: 'Include conversation notes. Default false.' },
        limit: { type: 'integer', minimum: 1, maximum: 1000, description: 'Newest first. Default 200.' },
      },
      additionalProperties: false,
    },
    async run(args) {
      const { include_notes, limit, ...filters } = args
      const d = await fetchInsights(filters, { notes: Boolean(include_notes) })
      const max = Math.min(Math.max(Number(limit) || 200, 1), 1000)
      return {
        period: d.period,
        filters: d.filters,
        total: d.leads.length,
        returned: Math.min(d.leads.length, max),
        statusGuide: d.statusGuide,
        leads: d.leads.slice(0, max),
      }
    },
  },
]

// ── MCP over stdio ───────────────────────────────────────────────────────

const send = (msg) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...msg })}\n`)

async function handle(msg) {
  const { id, method, params } = msg
  if (id === undefined || id === null) return // notification: nothing to answer
  switch (method) {
    case 'initialize':
      return send({
        id,
        result: {
          protocolVersion: params?.protocolVersion ?? '2025-06-18',
          capabilities: { tools: {} },
          serverInfo: { name: 'lateef-crm', version: '1.0.0' },
          instructions:
            'Read-only access to the Lateef Properties lead CRM. Use crm_pipeline_summary first, crm_meta_ad_outcomes to judge Meta ads by lead quality, and crm_list_leads for individual leads.',
        },
      })
    case 'ping':
      return send({ id, result: {} })
    case 'tools/list':
      return send({ id, result: { tools: TOOLS.map(({ run, ...t }) => ({ ...t, annotations: { readOnlyHint: true } })) } })
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === params?.name)
      if (!tool) return send({ id, error: { code: -32602, message: `Unknown tool: ${params?.name}` } })
      try {
        const data = await tool.run(params.arguments ?? {})
        return send({ id, result: { content: [{ type: 'text', text: JSON.stringify(data) }] } })
      } catch (e) {
        log(tool.name, e)
        return send({ id, result: { isError: true, content: [{ type: 'text', text: e instanceof Error ? e.message : String(e) }] } })
      }
    }
    default:
      return send({ id, error: { code: -32601, message: `Method not found: ${method}` } })
  }
}

createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return
  let msg
  try {
    msg = JSON.parse(line)
  } catch {
    return send({ id: null, error: { code: -32700, message: 'Parse error' } })
  }
  handle(msg).catch((e) => log('unhandled', e))
})
log('ready', URL_BASE ? `-> ${new URL(URL_BASE).host}` : '(CRM_INSIGHTS_URL not set)')
