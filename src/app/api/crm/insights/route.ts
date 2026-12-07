import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { brochureStats, loadLeadReport, periodText, projectRows, readReportParams } from '@/lib/lead-report-data'
import { countLeads, projectOptions, sourceRows, CHANNELS } from '@/lib/lead-report-groups'
import { LEAD_STATUSES } from '@/lib/lead-status'
import { STATUS_GUIDE, insightRow, insightsTokenOk } from '@/lib/lead-insights'

/**
 * GET /api/crm/insights - read-only lead outcomes for the Claude Desktop MCP
 * bridge in tools/crm-mcp.
 *
 * Authenticated by `Authorization: Bearer <CRM_INSIGHTS_TOKEN>`, not a Payload
 * user: every user can write to Leads, and this caller must only ever read.
 * With the variable unset the endpoint answers 404, so it is off by default.
 *
 * Takes the Reports page's filters (period, from, to, status, project,
 * channel) through the same loader, so the numbers match the dashboard.
 * `notes=1` adds conversation notes with phone numbers masked. No names,
 * phones, emails or IPs are ever returned; see src/lib/lead-insights.ts.
 */
export async function GET(req: Request) {
  const secret = process.env.CRM_INSIGHTS_TOKEN
  if (!secret) return new NextResponse('Not found', { status: 404 })
  if (!insightsTokenOk(req.headers.get('authorization'), secret))
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const sp = new URL(req.url).searchParams
  const payload = await getPayload({ config })
  const report = await loadLeadReport(payload, readReportParams(sp))
  const includeNotes = sp.get('notes') === '1'

  const leads = report.leads.map((l) =>
    insightRow(l, {
      projectKey: report.projectKeyOf.get(l.id) ?? 'general',
      projects: report.projects,
      opens: l.brochureId ? (report.opens.get(l.brochureId) ?? 0) : 0,
      dwellMs: l.brochureId ? (report.dwell.get(l.brochureId) ?? 0) : 0,
      includeNotes,
    }),
  )
  const brochure = brochureStats(report)

  return NextResponse.json(
    {
      generatedAt: new Date().toISOString(),
      period: periodText(report),
      filters: {
        period: report.period,
        from: report.range.from ?? null,
        to: report.range.to ?? null,
        status: report.status ?? null,
        project: report.projectLabel,
        channel: report.channel ?? null,
      },
      statusGuide: STATUS_GUIDE,
      filterOptions: {
        projects: projectOptions(report.projects),
        channels: CHANNELS,
        statuses: LEAD_STATUSES,
      },
      summary: {
        ...countLeads(report.leads),
        brochureOpened: brochure.opened,
        avgBrochureSeconds: Math.round(brochure.avgDwell / 1000),
      },
      byProject: projectRows(report),
      bySource: sourceRows(report.leads),
      leads,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
