import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

function load(file, deps) {
  const module = { exports: {} }
  const code = ts.transpileModule(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    console,
    require: (key) => {
      if (!(key in deps)) throw Error(`Unexpected import ${key}`)
      return deps[key]
    },
  })
  return module.exports
}

const status = load('src/lib/lead-status.ts', {})
const groups = load('src/lib/lead-report-groups.ts', { './lead-status': status })
const report = load('src/lib/lead-report.ts', { '@payloadcms/db-postgres': { sql: () => null } })
const { insightsTokenOk, insightRow, maskNumbers } = load('src/lib/lead-insights.ts', {
  'node:crypto': { default: crypto },
  './lead-status': status,
  './lead-report-groups': groups,
  './lead-report': report,
})

const SECRET = 'a'.repeat(40)

test('token: only the exact bearer secret passes, and a short or missing secret disables access', () => {
  assert.equal(insightsTokenOk(`Bearer ${SECRET}`, SECRET), true)
  assert.equal(insightsTokenOk(`Bearer ${SECRET}x`, SECRET), false)
  assert.equal(insightsTokenOk(SECRET, SECRET), false)
  assert.equal(insightsTokenOk(null, SECRET), false)
  assert.equal(insightsTokenOk('Bearer ', ''), false)
  assert.equal(insightsTokenOk('Bearer short', 'short'), false)
  assert.equal(insightsTokenOk(`Bearer ${SECRET}`, undefined), false)
})

test('phone-like numbers in notes are masked; prices and dates survive', () => {
  assert.equal(maskNumbers('Call 0300 1234567 or +92-300-1234567'), 'Call [number] or [number]')
  assert.equal(maskNumbers('Budget 1.5 crore, visit 12/12/2026, 3 bed'), 'Budget 1.5 crore, visit 12/12/2026, 3 bed')
})

const lead = {
  id: 7,
  name: 'Secret Name',
  phone: '03001234567',
  email: 'x@example.com',
  clientIp: '1.2.3.4',
  fbc: 'fb.1.abc',
  status: 'not-a-fit',
  unqualifiedReason: 'Budget too low',
  acquisitionSource: 'meta-ads',
  metaAdName: 'Tulip video 1',
  metaLeadId: '123',
  firstTouchCampaign: 'Tulip Leads',
  conversationNotes: 'Said call back on 0333 7654321',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
}
const ctx = { projectKey: 'p:1', projects: [{ id: 1, title: 'Tulip Comforts' }], opens: 2, dwellMs: 61400 }

test('rows carry outcome and Meta attribution but never identity fields', () => {
  const row = insightRow(lead, { ...ctx, includeNotes: false })
  assert.equal(row.statusLabel, 'Not a Fit')
  assert.equal(row.reasonNotProceeding, 'Budget too low')
  assert.equal(row.project, 'Tulip Comforts')
  assert.equal(row.metaCampaign, 'Tulip Leads')
  assert.equal(row.metaAd, 'Tulip video 1')
  assert.equal(row.createdPkt, '2026-12-01 15:00')
  assert.equal(row.brochureSeconds, 61)
  assert.equal('notes' in row, false)
  const text = JSON.stringify(row)
  for (const secret of ['Secret Name', '03001234567', 'x@example.com', '1.2.3.4', 'fb.1.abc'])
    assert.equal(text.includes(secret), false, secret)
})

test('notes are opt-in and masked', () => {
  const row = insightRow(lead, { ...ctx, includeNotes: true })
  assert.equal(row.notes, 'Said call back on [number]')
})
