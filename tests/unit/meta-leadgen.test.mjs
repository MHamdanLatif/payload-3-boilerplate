import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import crypto from 'node:crypto'
import vm from 'node:vm'
import ts from 'typescript'

function load(file, deps = {}, globals = {}) {
  const module = { exports: {} }
  const code = ts.transpileModule(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    process,
    console,
    Buffer,
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    setInterval,
    globalThis: {},
    ...globals,
    require: (key) => {
      if (key === 'crypto') return crypto
      if (!(key in deps)) throw Error(`Unexpected import ${key}`)
      return deps[key]
    },
  })
  return module.exports
}

const noFunnel = { './meta-crm-funnel': { reportCrmFunnel: async () => {} } }
const lib = load('src/lib/meta-leadgen.ts', noFunnel)

test('signature: accepts Meta HMAC of the exact bytes, rejects anything else', () => {
  const raw = Buffer.from('{"object":"page","entry":[]}')
  const sig = 'sha256=' + crypto.createHmac('sha256', 's3cret').update(raw).digest('hex')
  assert.equal(lib.verifySignature(raw, sig, 's3cret'), true)
  assert.equal(lib.verifySignature(raw, sig, 'other'), false)
  assert.equal(lib.verifySignature(Buffer.from(raw.toString() + ' '), sig, 's3cret'), false)
  assert.equal(lib.verifySignature(raw, null, 's3cret'), false)
  assert.equal(lib.verifySignature(raw, 'sha1=abc', 's3cret'), false)
  assert.equal(lib.verifySignature(raw, 'sha256=zz', 's3cret'), false)
  assert.equal(lib.verifySignature(raw, sig, ''), false)
})

test('webhook: only Page leadgen changes with numeric ids are taken', () => {
  const events = lib.parseWebhook({
    object: 'page',
    entry: [
      {
        id: '111',
        changes: [
          { field: 'leadgen', value: { leadgen_id: '9007199254740993', form_id: 22, page_id: '111' } },
          { field: 'feed', value: { leadgen_id: '1' } },
          { field: 'leadgen', value: { leadgen_id: '../me' } },
        ],
      },
    ],
  })
  assert.deepEqual(JSON.parse(JSON.stringify(events)), [{ leadgenId: '9007199254740993', formId: '22', pageId: '111' }])
  assert.deepEqual(lib.parseWebhook({ object: 'user', entry: [] }).length, 0)
  assert.equal(lib.parseWebhook(null).length, 0)
})

const projects = [
  { kind: 'featured', id: 1, title: 'Saima Elite', slug: 'saima-elite' },
  { kind: 'featured', id: 2, title: 'Saima Elite Enclave', slug: 'saima-elite-enclave' },
  { kind: 'featured', id: 3, title: 'Tulip Comforts', slug: 'tulip-comforts' },
  { kind: 'marketed', id: 7, title: 'Tulip Comforts', slug: 'tulip-comforts-offer', linkedProject: 3 },
  { kind: 'marketed', id: 8, title: 'Korangi Creek Homes', slug: 'korangi-creek', linkedProject: null },
]

test('project: matched from the form name, longest title wins, featured beats marketed', () => {
  assert.equal(lib.matchProject('Saima Elite Enclave – Nov leads', projects).id, 2)
  assert.equal(lib.matchProject('saima-elite form', projects).id, 1)
  const tulip = lib.matchProject('TULIP COMFORTS | Payment plan', projects)
  assert.equal(tulip.kind, 'featured')
  assert.equal(tulip.id, 3)
  assert.equal(lib.matchProject('Korangi Creek Homes test', projects).id, 8)
  assert.equal(lib.matchProject('General enquiry', projects), null)
  assert.equal(lib.matchProject(undefined, projects), null)
  // Whole words only: "Tulip Comfortsville" is not Tulip Comforts.
  assert.equal(lib.matchProject('Tulip Comfortsville', projects), null)
})

const graphLead = {
  id: '1234567890123456789',
  created_time: '2026-11-26T10:00:00+0000',
  ad_name: 'Tulip – Video 1',
  adset_name: 'Karachi 25-45',
  campaign_name: 'Tulip Comforts Leads',
  platform: 'ig',
  field_data: [
    { name: 'full_name', values: ['Ali Raza'] },
    { name: 'phone_number', values: ['+923001234567'] },
    { name: 'email', values: ['ali@example.com'] },
    { name: 'what_is_your_budget?', values: ['1–1.5 crore'] },
    { name: 'which_unit_are_you_interested_in?', values: ['3 bed'] },
    { name: 'when_do_you_plan_to_buy?', values: ['Within 3 months'] },
  ],
}

test('mapping: standard fields, budget and unit, notes, attribution and project', () => {
  const d = lib.mapLead(graphLead, 'Tulip Comforts - Nov', projects[2])
  assert.equal(d.name, 'Ali Raza')
  assert.equal(d.phone, '+923001234567')
  assert.equal(d.email, 'ali@example.com')
  assert.equal(d.budget, '1–1.5 crore')
  assert.equal(d.interestedUnitType, '3 bed')
  assert.equal(d.notes, 'Meta instant form: Tulip Comforts - Nov\nWhen do you plan to buy: Within 3 months')
  assert.equal(d.sourceKind, 'meta-ad')
  assert.equal(d.acquisitionSource, 'meta-ads')
  assert.equal(d.metaLeadId, '1234567890123456789')
  assert.equal(d.metaAdName, 'Tulip – Video 1')
  assert.equal(d.firstTouchSource, 'instagram')
  assert.equal(d.firstTouchMedium, 'instant-form')
  assert.equal(d.firstTouchCampaign, 'Tulip Comforts Leads')
  assert.equal(d.firstTouchTerm, 'Karachi 25-45')
  assert.equal(d.firstTouchAt, '2026-11-26T10:00:00.000Z')
  assert.equal(d.acquiredProject, 3)
  assert.equal(d.currentInterestedProject, 3)
  assert.equal(d.sourceName, 'Tulip Comforts')
  assert.equal(d.conversionSurface, undefined) // never crm-manual, so notifications fire
})

test('mapping: marketed project links through to its featured project; gaps never drop the lead', () => {
  const m = lib.mapLead(graphLead, 'x', projects[3])
  assert.equal(m.marketedProject, 7)
  assert.equal(m.acquiredProject, 3)
  const unlinked = lib.mapLead(graphLead, 'x', projects[4])
  assert.equal(unlinked.marketedProject, 8)
  assert.equal(unlinked.acquiredProject, undefined)

  const bare = lib.mapLead({ id: '5', field_data: [{ name: 'first_name', values: ['Sara'] }, { name: 'last_name', values: ['K'] }], is_organic: true }, undefined, null)
  assert.equal(bare.name, 'Sara K')
  assert.equal(bare.phone, 'Not provided')
  assert.equal(bare.acquisitionSource, undefined)
  assert.equal(bare.notes, 'Meta instant form\nSubmitted from the Page, not from an ad')
  assert.equal(bare.acquiredProject, undefined)
  assert.equal(lib.mapLead({ id: '6' }, undefined, null).name, 'Meta lead (no name given)')
})

function stubPayload(existing = []) {
  const created = []
  return {
    created,
    logger: { warn() {}, info() {}, error() {} },
    async find({ collection, where }) {
      if (collection === 'featured-projects') return { docs: projects.filter((p) => p.kind === 'featured') }
      if (collection === 'marketed-projects') return { docs: projects.filter((p) => p.kind === 'marketed') }
      const id = where.metaLeadId.equals
      return { docs: [...existing, ...created].filter((l) => l.metaLeadId === id) }
    },
    async create({ data }) {
      if (created.some((l) => l.metaLeadId === data.metaLeadId)) throw new Error('duplicate key value violates unique constraint')
      created.push(data)
      return data
    },
  }
}

function withGraph(routes) {
  const calls = []
  const fetch = async (url) => {
    calls.push(url.toString())
    const path = url.pathname.replace(/^\/v[\d.]+\//, '')
    const body = routes[path]
    return { ok: Boolean(body), status: body ? 200 : 404, statusText: '', json: async () => body ?? { error: { message: 'nope' } } }
  }
  return { calls, fetch }
}

test('ingest: fetches answers and form name, files under the project, saves once', async () => {
  process.env.META_LEADGEN_PAGE_TOKEN = 'page-token'
  process.env.META_APP_SECRET = 'secret'
  const g = withGraph({ [graphLead.id]: { ...graphLead, form_id: '42' }, 42: { name: 'Tulip Comforts - Nov' } })
  const reported = []
  const { ingestMetaLead } = load('src/lib/meta-leadgen.ts', {
    './meta-crm-funnel': {
      reportCrmFunnel: async (_payload, lead) => {
        reported.push(lead.metaLeadId)
        throw new Error('Meta down')
      },
    },
  }, { fetch: g.fetch })
  const payload = stubPayload()
  // A failed CRM event never fails the save, and a repeat delivery sends nothing.
  assert.equal(await ingestMetaLead(payload, graphLead.id), 'created')
  assert.equal(await ingestMetaLead(payload, graphLead.id), 'duplicate')
  assert.deepEqual(reported, [graphLead.id])
  assert.equal(payload.created.length, 1)
  assert.equal(payload.created[0].acquiredProject, 3)
  assert.equal(payload.created[0].metaLeadId, graphLead.id)
  assert.ok(g.calls.every((u) => u.includes('access_token=page-token')))
})

test('ingest: a Graph failure throws so the webhook answers 500 and Meta retries', async () => {
  process.env.META_LEADGEN_PAGE_TOKEN = 'page-token'
  const { ingestMetaLead } = load('src/lib/meta-leadgen.ts', noFunnel, { fetch: withGraph({}).fetch })
  await assert.rejects(ingestMetaLead(stubPayload(), '777'), /Graph 404/)
})

test('backup sync: saves only leads the CRM does not have yet', async () => {
  process.env.META_LEADGEN_PAGE_TOKEN = 'page-token'
  process.env.META_APP_SECRET = 'secret'
  process.env.META_PAGE_ID = '111'
  const g = withGraph({
    '111/leadgen_forms': { data: [{ id: '42', name: 'Saima Elite Enclave form' }] },
    '42/leads': { data: [{ id: '100' }, { id: '101' }] },
    100: { id: '100', form_id: '42', field_data: [{ name: 'full_name', values: ['A'] }, { name: 'phone_number', values: ['03001112222'] }] },
    101: { id: '101', form_id: '42', field_data: [{ name: 'full_name', values: ['B'] }] },
  })
  const { syncRecentMetaLeads } = load('src/lib/meta-leadgen.ts', noFunnel, { fetch: g.fetch })
  const payload = stubPayload([{ metaLeadId: '100' }])
  const res = await syncRecentMetaLeads(payload)
  assert.deepEqual({ ...res }, { checked: 2, created: 1, failed: 0 })
  assert.equal(payload.created[0].metaLeadId, '101')
  assert.equal(payload.created[0].acquiredProject, 2)
  assert.ok(g.calls.some((u) => u.includes('filtering=')))
  delete process.env.META_PAGE_ID
})

test('CAPI: a form lead is sent as a CRM conversion-leads event with its exact lead id', async () => {
  process.env.META_CAPI_ACCESS_TOKEN = 'capi'
  let body
  const fetch = async (_url, init) => {
    body = init.body
    return { ok: true, json: async () => ({ events_received: 1 }) }
  }
  const { sendCapiEvent } = load('src/lib/meta-capi.ts', {}, { fetch })
  await sendCapiEvent({ eventName: 'QualifiedLead', leadId: '1234567890123456789', phone: '+923001234567', customData: { lead_status: 'qualified' } })
  assert.match(body, /"lead_id":1234567890123456789[,}]/)
  const event = JSON.parse(body.replace(/"lead_id":(\d+)/, '"lead_id":"$1"')).data[0]
  assert.equal(event.action_source, 'system_generated')
  assert.equal(event.custom_data.event_source, 'crm')
  assert.equal(event.custom_data.lead_event_source, 'Lateef Properties CRM')
  assert.equal(event.custom_data.lead_status, 'qualified')

  await sendCapiEvent({ eventName: 'QualifiedLead', phone: '03001234567' })
  const web = JSON.parse(body).data[0]
  assert.equal(web.action_source, 'website')
  assert.equal(web.user_data.lead_id, undefined)

  await sendCapiEvent({ eventName: 'CRM_NewLead', leadId: '1234567890123456', phone: 'Not provided' })
  assert.equal(JSON.parse(body).data[0].user_data.ph, undefined)
  delete process.env.META_CAPI_ACCESS_TOKEN
})

test('hidden project field: wins over the form name, typos fall back and stay visible', () => {
  const withField = (value, name = 'project') => ({ id: '9', field_data: [{ name: 'full_name', values: ['Z'] }, { name, values: [value] }] })
  // The field decides even when the form name says something else.
  assert.equal(lib.resolveProject(withField('Tulip Comforts'), 'Saima Elite Enclave form', projects).id, 3)
  assert.equal(lib.resolveProject(withField('tulip-comforts'), undefined, projects).id, 3)
  assert.equal(lib.resolveProject(withField('Saima Elite Enclave', 'Project Name'), undefined, projects).id, 2)
  // A typo matches nothing, so the form name is used instead.
  assert.equal(lib.resolveProject(withField('Tulp Comforts'), 'Saima Elite Enclave form', projects).id, 2)
  assert.equal(lib.resolveProject(withField('Tulp Comforts'), 'Lead form 1', projects), null)
  assert.equal(lib.projectFieldValue({ id: '1', field_data: [{ name: 'projects_you_like', values: ['x'] }] }), undefined)

  // Matched: routing only, not an answer in the notes. Unmatched: kept in the notes.
  assert.doesNotMatch(lib.mapLead(withField('Tulip Comforts'), 'f', projects[2]).notes, /Project/)
  assert.match(lib.mapLead(withField('Tulp Comforts'), 'f', null).notes, /Project: Tulp Comforts/)
})

test('ingest: the hidden project field files the lead under that project', async () => {
  process.env.META_LEADGEN_PAGE_TOKEN = 'page-token'
  const lead = { id: '555', form_id: '43', field_data: [{ name: 'full_name', values: ['Q'] }, { name: 'project', values: ['Tulip Comforts'] }] }
  const g = withGraph({ 555: lead, 43: { name: 'November lead form' } })
  const { ingestMetaLead } = load('src/lib/meta-leadgen.ts', noFunnel, { fetch: g.fetch })
  const payload = stubPayload()
  assert.equal(await ingestMetaLead(payload, '555'), 'created')
  assert.equal(payload.created[0].acquiredProject, 3)
  assert.equal(payload.created[0].sourceName, 'Tulip Comforts')
})
