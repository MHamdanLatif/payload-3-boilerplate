import type { CollectionConfig } from 'payload'
import { authenticated } from '../access/authenticated'
import { attributionFields } from './Leads/attributionFields'
import { statusOptions } from '@/lib/lead-status'
import { leadAfterChange } from './Leads/hooks/leadAfterChange'
import { seedLeadDefaults } from './Leads/hooks/seedLeadDefaults'
import { prepareFollowUp } from './Leads/hooks/prepareFollowUp'
import { guardLeadDelete } from './Leads/hooks/guardLeadDelete'
import { phoneKey } from '@/lib/phone-key'

/**
 * Every website / Meta lead lives here — the native CRM that replaces Privyr.
 *
 * On create, hooks fire the owner's WhatsApp alert and auto-send the lead their
 * trackable brochure link. When an agent sets status to qualified/junk, a Meta
 * Conversions API event is sent so ad optimisation learns from real outcomes.
 * All outbound calls are best-effort (logged, never block the save).
 *
 * Read/update/delete are admin-only; creates come from the server route via the
 * Local API (which overrides access).
 */
export const Leads: CollectionConfig = {
  slug: 'leads',
  access: {
    create: authenticated,
    read: authenticated,
    update: authenticated,
    delete: authenticated,
  },
  admin: {
    useAsTitle: 'name',
    group: 'CRM',
    defaultColumns: ['name', 'phone', 'sourceName', 'status', 'followUpAt', 'brochureOpenedAt', 'source', 'createdAt'],
    description:
      'Every website & Meta lead. Set “Status” after calling — qualified/junk feeds Meta CAPI. The trackable brochure link and WhatsApp alerts fire automatically on new leads.',
  },
  hooks: {
    // beforeChange: fill brochureId + brochure assets from the linked project.
    beforeChange: [
      seedLeadDefaults,
      prepareFollowUp,
      // Normalised number for repeat-enquiry detection. Never merges or blocks anything.
      ({ data, originalDoc }) => {
        if (data.phone !== undefined || !originalDoc?.phoneKey)
          data.phoneKey = phoneKey(data.phone ?? originalDoc?.phone)
        return data
      },
    ],
    // afterChange: WhatsApp owner alert + brochure auto-send (create); Meta CAPI
    // on qualify/junk. Never throws.
    afterChange: [leadAfterChange],
    // beforeDelete: leads with saved schedules or a finance deal are deleted
    // from the CRM record, which asks what happens to them first.
    beforeDelete: [guardLeadDelete],
  },
  fields: [
    // ── Qualification (sidebar, prominent) ──────────────────────────────────
    {
      name: 'status',
      type: 'select',
      // Not `required` at the type level so server creates needn't pass it — the
      // defaultValue + NOT NULL DEFAULT column guarantee it's always set.
      defaultValue: 'unqualified',
      // Defined once in src/lib/lead-status.ts and shared with the dashboard and
      // the CSV export, which previously each printed the raw database value.
      options: statusOptions,
      admin: {
        position: 'sidebar',
        description:
          'New → Contacted → Brochure Not Opened / Engaged → Qualified → Site Visited → Closed Won, with Not a Fit and Invalid / Junk as outcomes. Brochure Not Opened and Engaged are set automatically when the brochure is sent and opened; the rest are set by hand. Meta is told QualifiedLead once when a lead reaches Qualified, Site Visited or Closed Won, and DisqualifiedLead for Invalid / Junk. Not a Fit sends nothing.',
      },
    },
    {
      // Pins the lead to the top of the CRM list until it is unstarred. Shared by
      // everyone who uses the CRM, not per user. Never NULL in practice (the
      // column default fills existing rows, defaultValue fills new ones), which
      // matters because a NULL would sort above `true` in a descending sort.
      name: 'starred',
      type: 'checkbox',
      label: 'Starred (pinned to top)',
      defaultValue: false,
      index: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'unqualifiedReason',
      type: 'textarea',
      label: 'Reason not proceeding',
      admin: {
        position: 'sidebar',
        description:
          'Why this lead is not moving forward - covers Not a Fit and Invalid / Junk. Optional, and never required: a blocked save is worse than a missing note.',
      },
    },

    // ── Project attribution ────────────────────────────────────────────────
    // Three concepts, not one mutable field. A buyer enters through Saima Elite,
    // dislikes it, is shown Tulip Comforts and buys Tulip: the acquisition is
    // still Saima Elite, and collapsing that into one field would destroy the
    // record of which project's advertising actually produced the sale.
    {
      name: 'acquiredProject',
      type: 'relationship',
      relationTo: 'featured-projects',
      label: 'Acquired through project',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description:
          'The project whose marketing brought this buyer in. Write-once - enforced in beforeChange, not just here - because this is what project-level ad spend is judged against.',
      },
    },
    {
      name: 'currentInterestedProject',
      type: 'relationship',
      relationTo: 'featured-projects',
      label: 'Currently interested in',
      admin: {
        position: 'sidebar',
        description: 'What they are actually considering now. Changes freely as sales cross-sells.',
      },
    },
    {
      name: 'closedProject',
      type: 'relationship',
      relationTo: 'featured-projects',
      label: 'Closed on project',
      admin: {
        position: 'sidebar',
        description: 'What they actually bought. May differ from the project that acquired them.',
      },
    },
    {
      // Paid landing pages live in their own collection, so the three
      // relationships above cannot point at them. Making those polymorphic would
      // migrate them into a join table — a destructive rewrite of live CRM data
      // — so this sits alongside instead. `linkedProject` on the marketed doc
      // still stamps acquiredProject, which keeps project-level reporting whole.
      name: 'marketedProject',
      type: 'relationship',
      relationTo: 'marketed-projects',
      label: 'Acquired through ad page',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description:
          'The paid landing page this lead registered on. Write-once, for the same reason as Acquired through project.',
      },
    },
    {
      name: 'brochureId',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Auto-generated. The trackable link is /brochure/<this id>.',
      },
    },
    // "Send File" — manual brochure send via WhatsApp (wa.me). No
    // Meta charges; the owner reviews and taps send. Renders in the sidebar.
    {
      name: 'sendFile',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: {
          Field: '@/components/admin/SendFileButton#SendFileButton',
        },
      },
    },

    // ── Core lead ───────────────────────────────────────────────────────────
    { name: 'name', type: 'text', required: true },
    { name: 'phone', type: 'text', required: true },
    {
      name: 'phoneKey',
      type: 'text',
      index: true,
      admin: {
        readOnly: true,
        description: 'Normalised phone used to flag repeat enquiries. Empty when the number is not valid.',
      },
    },
    { name: 'email', type: 'text' },
    {
      name: 'conversationNotes',
      type: 'textarea',
      label: 'Conversation notes',
      admin: { description: 'Keep dated pointers from client discussions, preferences and next steps here. Existing enquiry notes remain below.' },
    },
    {
      name: 'followUpAt',
      type: 'date',
      label: 'Follow-up reminder',
      index: true,
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        description: 'No reminder by default. Choose a future date and time to receive a CRM app notification. The lead stays in Follow-ups until marked contacted or the reminder is cleared. The admin picker uses your browser timezone.',
      },
    },
    { name: 'followUpSentAt', type: 'date', access: { create: () => false, update: () => false }, admin: { readOnly: true } },
    { name: 'followUpRepeatSentAt', type: 'date', access: { create: () => false, update: () => false }, admin: { readOnly: true } },
    { name: 'followUpStatus', type: 'text', access: { create: () => false, update: () => false }, admin: { readOnly: true } },
    { name: 'followUpRetryAt', type: 'date', access: { create: () => false, update: () => false }, admin: { hidden: true } },
    { name: 'followUpClaim', type: 'text', access: { create: () => false, update: () => false }, admin: { hidden: true } },
    {
      name: 'sourceKind',
      type: 'text',
      admin: {
        description:
          'project | marketed-project | listing | location | payment-plan | consultation | zero-results | meta-ad | unknown',
      },
    },
    { name: 'sourceName', type: 'text', label: 'Enquiring about (name)' },
    { name: 'sourceSlug', type: 'text', label: 'Enquiring about (slug)' },
    {
      // Free text, not a select: the options are built per project from its own
      // unit rows, and the value stored is the label the buyer actually saw. A
      // select would mint an enum that needs an ALTER TYPE every time a unit
      // configuration is added.
      name: 'interestedUnitType',
      type: 'text',
      label: 'Interested in unit',
      admin: {
        description:
          'What they picked on the ad page form. "Not sure yet" is a real answer, not a missing one.',
      },
    },
    { name: 'placement', type: 'text' },
    { name: 'source', type: 'text', label: 'Source tag' },

    // Structured attribution. The legacy 'source' above is intentionally kept:
    // it is the only attribution the pre-existing leads have, and rewriting it
    // would destroy that history.
    ...attributionFields,

    { name: 'notes', type: 'textarea' },
    { name: 'propertyType', type: 'text' },
    { name: 'budget', type: 'text' },
    {
      name: 'searchedParams',
      type: 'json',
      admin: { description: 'Filters from the /properties no-results form, when applicable.' },
    },

    // ── Meta attribution — captured at submission, reused for CAPI matching ──
    {
      type: 'collapsible',
      label: 'Meta attribution',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'eventId',
          type: 'text',
          admin: { readOnly: true, description: 'Dedup key shared with the browser Pixel Lead event.' },
        },
        { name: 'fbclid', type: 'text', admin: { readOnly: true } },
        { name: 'fbc', type: 'text', admin: { readOnly: true, description: '_fbc cookie value.' } },
        { name: 'fbp', type: 'text', admin: { readOnly: true, description: '_fbp cookie value.' } },
        { name: 'clientIp', type: 'text', admin: { readOnly: true } },
        { name: 'userAgent', type: 'text', admin: { readOnly: true } },
        {
          name: 'metaAdName',
          type: 'text',
          admin: { description: 'Ad / campaign name, for leads synced from a Meta Instant Form.' },
        },
        {
          // Unique: the webhook and the backup sync can both see the same lead.
          // Also sent back to Meta with QualifiedLead/DisqualifiedLead, which is
          // how Meta matches a CRM outcome to the exact form submission.
          name: 'metaLeadId',
          type: 'text',
          unique: true,
          index: true,
          admin: { readOnly: true, description: 'Meta Instant Form lead ID. Set automatically.' },
        },
      ],
    },

    // ── Brochure (trackable multi-asset link) ───────────────────────────────
    {
      type: 'collapsible',
      label: 'Brochure link assets',
      admin: {
        initCollapsed: true,
        description:
          "Fallback only. /brochure/<id> always shows the project's current brochure, map and video; these are used when the lead has no project or the project lacks that asset. PDF 2 always comes from here.",
      },
      fields: [
        { name: 'brochureHeadline', type: 'text', label: 'Headline (e.g. project name)' },
        { name: 'brochurePdfPrimary', type: 'upload', relationTo: 'media', label: 'Brochure PDF 1' },
        { name: 'brochurePdfSecondary', type: 'upload', relationTo: 'media', label: 'Brochure PDF 2' },
        {
          name: 'brochureMapEmbed',
          type: 'text',
          label: 'Google Maps embed URL',
          admin: { description: 'The `src` from a Google Maps “Embed a map” iframe.' },
        },
        {
          name: 'brochureVideoUrl',
          type: 'text',
          label: 'Video URL (YouTube / Vimeo)',
        },
      ],
    },

    // ── Delivery log (read-only diagnostics) ────────────────────────────────
    {
      type: 'collapsible',
      label: 'Delivery log',
      admin: { initCollapsed: true, description: 'Outbound automation status — CRM app alerts, brochure send & Meta CAPI.' },
      fields: [
        { name: 'ownerNotifiedAt', type: 'date', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'ownerNotifyStatus', type: 'text', admin: { readOnly: true } },
        { name: 'brochureSentAt', type: 'date', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'brochureSendStatus', type: 'text', admin: { readOnly: true } },
        {
          name: 'brochureOpenedAt',
          type: 'date',
          label: 'Brochure first opened',
          admin: {
            readOnly: true,
            date: { pickerAppearance: 'dayAndTime' },
            description: 'Read receipt — when the lead first opened their brochure link.',
          },
        },
        { name: 'capiEventName', type: 'text', admin: { readOnly: true } },
        { name: 'capiSentAt', type: 'date', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
        { name: 'capiStatus', type: 'text', admin: { readOnly: true } },
      ],
    },

    // ── Historical Privyr fields (retained for existing records; no forwarding) ─
    {
      name: 'privyrForwarded',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        hidden: true,
        readOnly: true,
        description: 'Historical forwarding result; Privyr is disconnected.',
      },
    },
    {
      name: 'privyrStatus',
      type: 'text',
      admin: {
        hidden: true,
        readOnly: true,
        description: 'Historical Privyr response; no new requests are sent.',
      },
    },
  ],
}
