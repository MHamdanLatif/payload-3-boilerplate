import { expect, type Page } from '@playwright/test'
import { createHmac } from 'node:crypto'
import http from 'node:http'
import { metaAppSecret, metaGraphPort, metaVerifyToken } from './env'

/**
 * Meta Instant Form leads arrive by webhook and land in the CRM like a website
 * enquiry. The Graph API is replaced by a local stub (META_GRAPH_BASE), so the
 * whole path runs: signature check, answer fetch, project match from the form
 * name, save, and duplicate suppression.
 */
export async function verifyMetaLeadgen(page: Page) {
  const media = await (await page.request.get('/api/media?limit=1')).json()
  const created = await page.request.post('/api/featured-projects', {
    data: {
      title: 'Meta Form Project E2E',
      slug: 'meta-form-project-e2e',
      builderName: 'E2E Builder',
      propertyType: 'Flat',
      location: 'Scheme 33',
      status: 'Ready to Move',
      elevationImages: [{ image: media.docs[0].id }],
      unitTypes: [{ type: '3 Bed Lounge', rooms: 3, price: 12000000 }],
      startingPrice: 12000000,
      paymentPlan: { enabled: false },
    },
  })
  expect(created.ok(), await created.text()).toBeTruthy()
  const project = (await created.json()).doc as { id: number }
  const leadId = `${Date.now()}1234567`
  // Unique per run: the app caches form names for a few minutes.
  const formId = `${Date.now()}`
  const graph: Record<string, unknown> = {
    [leadId]: {
      id: leadId,
      created_time: new Date().toISOString(),
      form_id: formId,
      ad_name: 'E2E Video Ad',
      adset_name: 'E2E Ad Set',
      campaign_name: 'E2E Campaign',
      platform: 'fb',
      field_data: [
        { name: 'full_name', values: ['Meta Form E2E'] },
        { name: 'phone_number', values: ['+923004445566'] },
        { name: 'email', values: ['meta-e2e@example.com'] },
        { name: 'what_is_your_budget?', values: ['2 crore'] },
        { name: 'when_do_you_plan_to_buy?', values: ['This month'] },
        // Hidden field set in the form; the form name below does not say the project.
        { name: 'project', values: ['Meta Form Project E2E'] },
      ],
    },
    [formId]: { name: 'November lead form' },
  }
  const tokens: string[] = []
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://stub')
    tokens.push(url.searchParams.get('access_token') || '')
    const body = graph[url.pathname.replace(/^\/v[\d.]+\//, '')]
    res.writeHead(body ? 200 : 404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(body ?? { error: { message: 'not found' } }))
  })
  await new Promise<void>((resolve) => server.listen(metaGraphPort, '127.0.0.1', resolve))

  try {
    // Subscription check: echo the challenge only for our verify token.
    const challenge = await page.request.get(
      `/api/meta/leadgen?hub.mode=subscribe&hub.verify_token=${metaVerifyToken}&hub.challenge=987654`,
    )
    expect(challenge.status()).toBe(200)
    expect(await challenge.text()).toBe('987654')
    expect((await page.request.get('/api/meta/leadgen?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1')).status()).toBe(403)

    const body = JSON.stringify({
      object: 'page',
      entry: [{ id: '111', time: Date.now(), changes: [{ field: 'leadgen', value: { leadgen_id: leadId, form_id: formId, page_id: '111' } }] }],
    })
    const sign = (secret: string) => 'sha256=' + createHmac('sha256', secret).update(body).digest('hex')
    const post = (signature: string) =>
      page.request.post('/api/meta/leadgen', {
        data: body,
        headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': signature },
      })

    // A forged or unsigned body is refused before anything is fetched.
    expect((await post(sign('not-the-secret'))).status()).toBe(401)
    expect(tokens).toHaveLength(0)

    const first = await post(sign(metaAppSecret))
    expect(first.status(), await first.text()).toBe(200)
    // Meta retries deliver the same lead again; it is saved once.
    expect((await post(sign(metaAppSecret))).status()).toBe(200)

    const found = await page.request.get(`/api/leads?depth=0&where[metaLeadId][equals]=${leadId}`)
    const { docs } = await found.json()
    expect(docs).toHaveLength(1)
    const lead = docs[0]
    expect(lead).toMatchObject({
      name: 'Meta Form E2E',
      phone: '+923004445566',
      email: 'meta-e2e@example.com',
      budget: '2 crore',
      sourceKind: 'meta-ad',
      acquisitionSource: 'meta-ads',
      metaAdName: 'E2E Video Ad',
      firstTouchCampaign: 'E2E Campaign',
      firstTouchTerm: 'E2E Ad Set',
      sourceName: 'Meta Form Project E2E',
      status: 'unqualified',
    })
    expect(lead.notes).toContain('When do you plan to buy: This month')
    expect(lead.notes).not.toContain('Project:')
    // Not a hand-entered lead, so the new-lead notification and reminders apply.
    expect(lead.conversionSurface ?? null).not.toBe('crm-manual')
    expect(lead.brochureId).toBeTruthy()
    expect(lead.phoneKey).toBeTruthy()

    expect(lead.acquiredProject).toBe(project.id)
    expect(lead.currentInterestedProject).toBe(project.id)

    expect(tokens.every((t) => t === 'e2e-page-token')).toBeTruthy()

    // The CRM funnel event is attempted after the save and logged on the lead.
    // Sending is disabled in e2e, so the log says so.
    const capiLog = async () => {
      const doc = await (await page.request.get(`/api/leads/${lead.id}?depth=0`)).json()
      return `${doc.status}: ${doc.capiEventName} ${doc.capiStatus}`
    }
    await expect.poll(capiLog).toBe('unqualified: CRM_NewLead not-configured')
    // Junk retries the unsent CRM_NewLead first, replacing this log value.
    const junked = await page.request.patch(`/api/leads/${lead.id}`, {
      data: { status: 'junk', capiStatus: 'e2e placeholder' },
    })
    expect(junked.ok(), await junked.text()).toBeTruthy()
    await expect.poll(capiLog).toBe('junk: CRM_NewLead not-configured')

    // It shows on the CRM dashboard as a Meta instant form lead.
    await page.goto(`/leads-dashboard/${lead.id}`)
    await expect(page.getByText('Meta Form E2E').first()).toBeVisible()
    await expect(page.getByText(/Meta instant form/).first()).toBeVisible()

    await page.request.delete(`/api/leads/${lead.id}`)
  } finally {
    await page.request.delete(`/api/featured-projects/${project.id}`)
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}
