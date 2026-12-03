import { parsePhoneNumberFromString } from 'libphonenumber-js'

export const MANUAL_SOURCES = ['whatsapp', 'whatsapp-ads', 'call', 'referral'] as const
type ManualSource = (typeof MANUAL_SOURCES)[number]

/** How each manual source was acquired: click-to-WhatsApp ads are Meta ads; a call has no channel of its own. */
const ACQUISITION = {
  whatsapp: 'whatsapp',
  'whatsapp-ads': 'meta-ads',
  call: 'manual',
  referral: 'referral',
} as const satisfies Record<ManualSource, string>

export function contactInput(body: Record<string, unknown>) {
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const raw = typeof body.phone === 'string' ? body.phone.trim() : ''
  if (!name || name.length > 120) throw new Error('Enter a name (up to 120 characters).')
  const phone = parsePhoneNumberFromString(raw, 'PK')
  if (!phone?.isValid())
    throw new Error(
      'Enter a valid phone number, including country code for numbers outside Pakistan.',
    )
  return { name, phone: phone.number }
}

export function projectId(value: unknown): number | null {
  if (value === '' || value == null) return null
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Choose a valid project.')
  return id
}

/** The listing or client typed in when "Other" is chosen as the project. */
export function otherProjectName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name || name.length > 120)
    throw new Error('Enter the listing or client name (up to 120 characters).')
  return name
}

export function manualAttribution(
  source: unknown,
  project: { id?: number; title: string; slug?: string | null; linkedProject?: number | { id: number } | null },
  kind: 'project' | 'marketed-project' | 'listing' = 'project',
) {
  if (!MANUAL_SOURCES.includes(source as ManualSource))
    throw new Error('Choose WhatsApp, WhatsApp Ads, Call or Referral.')
  // An "Other" listing is not a project in the CRM, so it links to none.
  const featuredId =
    kind === 'listing'
      ? undefined
      : kind === 'project'
        ? project.id
        : typeof project.linkedProject === 'object'
          ? project.linkedProject?.id
          : project.linkedProject
  return {
    sourceKind: kind,
    sourceName: project.title,
    sourceSlug: project.slug,
    source: String(source),
    acquisitionSource: ACQUISITION[source as ManualSource],
    conversionSurface: 'crm-manual' as const,
    placement: 'crm-manual',
    acquiredProject: featuredId,
    currentInterestedProject: featuredId,
    ...(kind === 'marketed-project' ? { marketedProject: project.id } : {}),
    firstTouchSource: String(source),
    firstTouchMedium: 'manual',
    firstTouchAt: new Date().toISOString(),
  }
}
