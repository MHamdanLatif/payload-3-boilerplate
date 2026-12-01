import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

function load(path, deps) {
  const module = { exports: {} }
  const code = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    process,
    require: (name) => {
      if (!(name in deps)) throw Error(name)
      return deps[name]
    },
  })
  return module.exports
}

const leadStatus = load('src/lib/lead-status.ts', {})

// Runs the hook for one status change and returns the Meta event sent, if any.
async function eventFor(prev, now, metaLeadId) {
  const sent = []
  const funnel = []
  let resolveDone
  const done = new Promise((r) => (resolveDone = r))
  const { leadAfterChange } = load('src/collections/Leads/hooks/leadAfterChange.ts', {
    '@/lib/lead-status': leadStatus,
    '@/lib/meta-crm-funnel': {
      reportCrmFunnel: async (_payload, doc, previous) => funnel.push([previous.status, doc.status]),
    },
    '@/lib/meta-capi': {
      sendCapiEvent: async (opts) => {
        sent.push(opts.eventName)
        return { ok: true, status: 'sent' }
      },
    },
  })
  leadAfterChange({
    doc: { id: 1, status: now, metaLeadId },
    previousDoc: { id: 1, status: prev },
    operation: 'update',
    context: {},
    req: { payload: { update: async () => resolveDone(), logger: { warn: () => {} } } },
  })
  await Promise.race([done, new Promise((r) => setTimeout(r, 50))])
  return metaLeadId ? { sent, funnel } : (sent[0] ?? null)
}

test('qualified, site visited and closed won report QualifiedLead once', async () => {
  assert.equal(await eventFor('contacted', 'qualified'), 'QualifiedLead')
  assert.equal(await eventFor('engaged', 'site-visit'), 'QualifiedLead')
  assert.equal(await eventFor('unqualified', 'closed-won'), 'QualifiedLead')
  assert.equal(await eventFor('qualified', 'site-visit'), null)
  assert.equal(await eventFor('site-visit', 'closed-won'), null)
  assert.equal(await eventFor('junk', 'qualified'), 'QualifiedLead')
})

test('only Invalid / Junk reports DisqualifiedLead; Not a Fit is silent', async () => {
  assert.equal(await eventFor('contacted', 'junk'), 'DisqualifiedLead')
  assert.equal(await eventFor('contacted', 'not-a-fit'), null)
  assert.equal(await eventFor('qualified', 'not-a-fit'), null)
})

test('early stages send nothing', async () => {
  for (const [prev, now] of [
    ['unqualified', 'contacted'],
    ['contacted', 'details-sent'],
    ['details-sent', 'engaged'],
  ]) {
    assert.equal(await eventFor(prev, now), null)
  }
})

test('site visit pending is internal and never sends a Meta event', async () => {
  for (const previous of leadStatus.LEAD_STATUSES) {
    assert.equal(await eventFor(previous, 'site-visit-pending'), null)
  }
  assert.equal(leadStatus.isQualifiedLead('site-visit-pending'), false)
  assert.equal(leadStatus.atLeast('site-visit-pending', 'site-visit'), false)
  assert.equal(await eventFor('site-visit-pending', 'site-visit'), 'QualifiedLead')
})

// Instant Form leads

function loadFunnel(sendCapiEvent = async () => ({ ok: true, status: 'sent (received 1)' })) {
  return load('src/lib/meta-crm-funnel.ts', {
    '@payloadcms/db-postgres': { sql: (_text, ...values) => values },
    './meta-capi': { sendCapiEvent },
  })
}
const { crmEventsFor } = loadFunnel()
const before = (status, capiEventName, capiStatus = 'sent (received 1)') => ({ status, capiEventName, capiStatus })
const events = (...args) => [...crmEventsFor(...args)]

test('form leads use the CRM funnel and never the website event names', async () => {
  const res = await eventFor('contacted', 'qualified', '1234567890123456')
  assert.deepEqual(res.sent, [])
  assert.deepEqual(res.funnel, [['contacted', 'qualified']])
})

test('form leads: every stage is sent once, in order', () => {
  assert.deepEqual(events('unqualified'), ['CRM_NewLead'])
  assert.deepEqual(events('qualified', before('contacted', 'CRM_NewLead')), ['CRM_Qualified'])
  assert.deepEqual(events('site-visit', before('qualified', 'CRM_Qualified')), ['CRM_SiteVisited'])
  assert.deepEqual(events('closed-won', before('site-visit', 'CRM_SiteVisited')), ['CRM_ClosedWon'])
})

test('form leads: skipped stages are filled in and earlier ones never repeat', () => {
  assert.deepEqual(events('site-visit', before('contacted', 'CRM_NewLead')), ['CRM_Qualified', 'CRM_SiteVisited'])
  assert.deepEqual(events('site-visit', before('site-visit-pending', 'CRM_Qualified')), ['CRM_SiteVisited'])
  assert.deepEqual(events('qualified', before('contacted', 'CRM_Qualified')), [])
  assert.deepEqual(events('qualified', before('site-visit', 'CRM_SiteVisited')), [])
  // A stale admin form wrote an older log value back.
  assert.deepEqual(events('site-visit', before('qualified', 'CRM_NewLead')), ['CRM_SiteVisited'])
})

test('form leads: failed events and leads saved before this change catch up', () => {
  assert.deepEqual(events('qualified', before('contacted', 'CRM_NewLead', 'timeout')), ['CRM_NewLead', 'CRM_Qualified'])
  assert.deepEqual(events('site-visit', before('qualified', 'CRM_Qualified', 'error: x')), ['CRM_Qualified', 'CRM_SiteVisited'])
  assert.deepEqual(events('qualified', before('contacted', null, null)), ['CRM_NewLead', 'CRM_Qualified'])
  assert.deepEqual(events('site-visit', before('qualified', 'QualifiedLead')), ['CRM_NewLead', 'CRM_Qualified', 'CRM_SiteVisited'])
})

test('form leads: junk is disqualified; silent statuses send nothing', () => {
  assert.deepEqual(events('junk', before('contacted', 'CRM_NewLead')), ['CRM_Disqualified'])
  assert.deepEqual(events('junk', before('contacted', 'CRM_Disqualified')), [])
  assert.deepEqual(events('qualified', before('junk', 'CRM_Disqualified')), ['CRM_Qualified'])
  for (const status of ['contacted', 'details-sent', 'engaged', 'site-visit-pending', 'not-a-fit', 'unqualified']) {
    assert.deepEqual(events(status, before('qualified', 'CRM_Qualified')), [])
    assert.deepEqual(events(status, before('unqualified', 'CRM_NewLead', 'timeout')), [])
  }
})

test('form leads: sending stops at the first failure and logs that event', async () => {
  const sent = []
  const { reportCrmFunnel } = loadFunnel(async (opts) => {
    sent.push(opts)
    return opts.eventName === 'CRM_Qualified' ? { ok: false, status: 'timeout' } : { ok: true, status: 'sent (received 1)' }
  })
  const writes = []
  const payload = { db: { drizzle: { execute: async (values) => writes.push([...values]) } } }
  const lead = { id: 5, status: 'closed-won', metaLeadId: '1234567890123456' }
  await reportCrmFunnel(payload, lead, before('contacted', null, null))
  assert.deepEqual(sent.map((e) => e.eventName), ['CRM_NewLead', 'CRM_Qualified'])
  assert.equal(sent[0].leadId, '1234567890123456')
  assert.equal(sent[0].eventId, 'crm-1234567890123456-CRM_NewLead')
  assert.deepEqual(writes, [['CRM_Qualified', 'timeout', 5]])

  await reportCrmFunnel(payload, { ...lead, status: 'not-a-fit' }, before('contacted', 'CRM_NewLead'))
  assert.equal(writes.length, 1)
})
