## Pending site visits

Use **Site visit Pending** for a lead who intends to visit but has not visited yet. In the CRM status selector, choose a reminder date/time in PKT and press **Save pending visit & reminder**. The status and reminder save together; entering this status requires a future reminder (an existing future reminder can also be retained in the admin). Follow-ups and phone notifications use the existing reminder workflow. Marking a reminder contacted clears it without marking the visit completed. Set **Site Visited** only after the actual visit. Pending visits send no Meta status signal and do not count as completed visits or qualified outcomes in reports.

Before deploying this status, apply migration `20261119_000001_site_visit_pending`; Railway does not run migrations automatically. Existing leads are unchanged. Verify with `node --test tests/unit/lead-capi.test.mjs tests/unit/follow-up.test.mjs` and `corepack pnpm test:e2e`.

## Creating marketing pages from featured projects

Save the Featured Project, then click **Create marketing page** in its CMS sidebar.
The action copies matching saved content into a normal **Marketing → Marketed Projects** entry and opens it for editing. Images, summary, builder history, amenities, location, brochure, video and available unit configurations are prefilled. Sold-out units are excluded; duplex labels are retained.

The new page starts with **Live** disabled and a unique campaign URL. Complete the campaign-specific information, review the URL and enable **Live** when ready. The existing marketing layout and fields are unchanged. Content edits are independent of the featured project; clicking the action again opens an existing linked campaign without overwriting it.

The `20261108_000000_four_bed_lounge` migration adds **4 Bed Lounge / 3 Bed Drawing** to project and listing unit types. Apply migrations during deployment before saving this new configuration. CMS and search filters share the same unit-type list.

<p align="center">
  <a href="https://funkyton.com/payload-cms/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://res.cloudinary.com/hczpmiapo/image/upload/v1732576652/Static%20assets/Logos/payload_V3_mhv6wc.png">
      <source media="(prefers-color-scheme: light)" srcset="https://res.cloudinary.com/hczpmiapo/image/upload/v1732576652/Static%20assets/Logos/payload_V3_mhv6wc.png">
      <img alt="Payload CMS logo" src="https://res.cloudinary.com/hczpmiapo/image/upload/v1732576652/Static%20assets/Logos/payload_V3_mhv6wc.png" width=100>
    </picture>
  </a>
  <a href="https://railway.app/template/L8TUlT?referralCode=-Yg50p">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://railway.app/brand/logo-light.svg">
      <source media="(prefers-color-scheme: light)" srcset="https://railway.app/brand/logo-dark.svg">
      <img alt="Railway logo" src="https://railway.app/brand/logo-light.svg" width=100>
    </picture>
  </a>
</p>

<h2 align="center">
  Payload CMS V3 Website Template<br>
  <a href="https://railway.app/deploy/L8TUlT?referralCode=-Yg50p">One-click deploy on Railway!</a>
</h2>

<h1 align="center">
  Need help?<br>
  <a href="https://funkyton.com/payload-cms/">Step by step guide and instructions</a>
</h1>

<p align="center">
  A powerful, flexible, and production-ready Payload CMS V3 website builder with PostgreSQL database.
</p>

<p align="center">
  <a href="https://github.com/payloadcms/payload/blob/main/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat" alt="PRs welcome!" />
  </a>
  <a href="https://discord.gg/payload">
    <img src="https://img.shields.io/badge/chat-on%20discord-7289DA.svg" alt="Discord Chat" />
  </a>
</p>

## About this boilerplate

This boilerplate is a pre-configured, ready-to-deploy solution for Payload CMS as a website builder. It includes a fully-working backend, enterprise-grade admin panel, and a beautifully designed, production-ready website. This template is optimized for seamless deployment on [Railway](https://railway.app?referralCode=-Yg50p), and uses PostgreSQL for both local development and production environments.

## Version Info

- **Payload CMS**: `3.82.1`
- **Next.js**: `16.2.3`
- **Node.js**: `^18.20.2 || >=20.9.0`

## Preconfigured Features & Integrations

- **Authentication**: Robust user authentication system
- **Access Control**: Role-based access control for admins and users
- **Premium Content**: Gated content for authenticated users
- **Comments**: User commenting system with admin approval
- **Layout Builder**: Flexible content creation with pre-configured blocks
- **Draft Preview**: Preview unpublished content before going live
- **SEO**: Built-in SEO optimization tools
- **Redirects**: Easy management of URL redirects
- **PostgreSQL Support**: Configured for both local and production use

### Railway Setup

Use one-click deploy template:

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template/L8TUlT?referralCode=-Yg50p)

### Local Setup

1. Clone proejct: (recommeded) Laucnh on Railway and ejct [watch how](https://www.youtube.com/watch?v=LJFek8JP8TE). Alternatively clone this repo or fork it.
2. Copy `.env.example` to `.env` (fill in your own values..)
3. Start PostgreSQL: `docker compose up -d postgres`
4. Install dependencies: `pnpm install` or `npm install`
5. Run development mode: `pnpm dev` or `npm run dev`
or
6. Build the project: `pnpm build` or `npm run build`
7. Start the server: `pnpm start` or `npm run start`

### Database schema changes (production is applied by hand)

> **Warning:** the maintainer's local `.env` points `DATABASE_URI` at the **production** database. Any command run from this checkout that loads the Payload config — `payload migrate`, `payload generate:types`, seed scripts, `pnpm dev`/`next build` with schema push, integration tests — talks to production unless you override `DATABASE_URI` first. Check it before running anything.

- `corepack pnpm payload migrate` is only for fresh databases and the disposable e2e database (localhost, name ending in `_e2e`). Never run it against production: production has historical, manually applied migrations, and Railway never runs migrations on deploy.
- Production schema changes are applied by hand with a scoped script in `scripts/` (`apply-*.ts`). Each one refuses to run without `NODE_ENV=production` and its own `APPLY_*=true` flag, writes a JSON backup of the affected schema and rows under `tmp/`, applies only its own migration in a single transaction, verifies the result and records it in `payload_migrations`. Take a full database backup first as well.
- When a section below names a migration, that is what `payload migrate` applies on a fresh/e2e database. For production, use the matching `apply-*.ts` script; where none exists, write a scoped one following `scripts/apply-lead-schedules.ts` rather than running `payload migrate`.

### Backups (CRM and finance)

`.github/workflows/db-backup.yml` backs up production every night at 03:00 PKT, free of charge, into a separate Cloudflare R2 bucket that the app cannot write to:

- **Database:** a full `pg_dump` (every CRM, finance and site table), restored into a scratch PostgreSQL and checked table by table against the live row counts **before** it is kept, then encrypted with [age](https://age-encryption.org). Every connection to production is read-only.
- **Finance proof files:** the `finance-private/` folder of the media bucket, archived and encrypted the same way.
- **Retention:** `daily/` copies for 30 days and a `monthly/` copy from the 1st of each month for a year, via R2 lifecycle rules.

Only the private key, kept offline, opens a backup. The repository is public, so the job prints pass/fail only, never counts or data. GitHub emails the owner when a scheduled run fails. `db-backup-selftest.yml` proves the scripts end to end (back up, encrypt, restore, compare) on throwaway data whenever they change. GitHub pauses scheduled workflows in a public repository after 60 days without commits; re-enable it from the Actions tab if that ever happens.

**One-time setup**

1. **Key (on your computer):** `winget install FiloSottile.age`, then `age-keygen -o lateef-backup-key.txt`. It prints the public key (`age1…`). Store the whole file in a password manager and delete it from disk. Losing it makes every backup unreadable.
2. **Cloudflare R2:** create the bucket `lateef-properties-backups`. In its **Settings → Object lifecycle rules**, delete objects with prefix `daily/` after 30 days and prefix `monthly/` after 365 days. Under **Manage API tokens**, create two tokens: **Object Read & Write** on `lateef-properties-backups` only, and **Object Read only** on `lateef-properties-media` only.
3. **GitHub → Settings → Secrets and variables → Actions:** add `BACKUP_DATABASE_URL` (Railway Postgres `DATABASE_PUBLIC_URL`), `BACKUP_AGE_RECIPIENT` (the `age1…` public key), `BACKUP_R2_ENDPOINT` (`https://<account-id>.r2.cloudflarestorage.com`), `BACKUP_R2_BUCKET` (`lateef-properties-backups`), `BACKUP_R2_ACCESS_KEY_ID` / `BACKUP_R2_SECRET_ACCESS_KEY` (read & write token), `MEDIA_R2_READ_ACCESS_KEY_ID` / `MEDIA_R2_READ_SECRET_ACCESS_KEY` (read-only token).
4. **Actions → Database backup → Run workflow** once, and check the files appear in the bucket.

**Restoring** (Linux, macOS or WSL, with PostgreSQL client tools of the production major version and `age`): download a `lateef-db-….dump.age` from the bucket, create a new empty database, then run `bash scripts/backup/restore.sh lateef-db-….dump.age lateef-backup-key.txt "<new database URL>"`. The script refuses any database that already has tables, so it cannot overwrite production. Check the restored data, then point `DATABASE_URI` at it. Finance files: `age -d -i lateef-backup-key.txt lateef-finance-files-….tar.gz.age | tar -xz`, then upload them back under `finance-private/` in the media bucket.

### End-to-End Testing

The Playwright suite boots a fresh PostgreSQL container, builds the app from scratch, creates the first admin user through the onboarding UI, seeds the demo content, submits a public comment, approves it in the admin UI, and verifies it appears on the public post page.

Before the first run, make sure Docker Desktop is running. The suite starts a fresh PostgreSQL container automatically.
For test determinism, the e2e harness uses bundled local seed images only during the test run. Normal seeding continues to use the hosted seed images.

1. Install everything required for e2e: `corepack pnpm e2e:install`
2. Run the suite headlessly: `corepack pnpm test:e2e`
3. Run the suite with a visible browser: `corepack pnpm test:e2e:headed`
4. Run the suite slowly and keep the browser open for manual review: `corepack pnpm test:e2e:manual`

What `e2e:install` does:

- Installs project dependencies
- Rebuilds native dependencies used by the app on Windows, including `sharp` and `esbuild`
- Downloads the Chromium browser used by Playwright

If you prefer `npm`, you can run:

1. `npm run e2e:install`
2. `npm run test:e2e`
3. `npm run test:e2e:headed`
4. `npm run test:e2e:manual`

`test:e2e:manual` runs the suite in headed mode with a visible slowdown between actions and pauses only at the end of the happy path. While paused, the browser stays open so you can click around and manually inspect seeded content, the admin area, and public pages. When you are done, resume or stop the Playwright session from the inspector/terminal.


### Requirements

- **Database**: PostgreSQL
- **Node.js**: Compatible version as specified in `package.json`

### CRM lead statuses and Meta

Lead statuses run **New → Contacted → Brochure Not Opened / Engaged → Qualified → Site Visited → Closed Won**, with **Not a Fit** and **Invalid / Junk** as outcomes (defined in `src/lib/lead-status.ts`). Sending the brochure sets Brochure Not Opened and opening it sets Engaged; the rest are set by hand. For website leads, Meta Conversions API receives `QualifiedLead` once when a lead first reaches Qualified, Site Visited or Closed Won, and `DisqualifiedLead` for Invalid / Junk. Not a Fit sends nothing, because a buyer who could afford the project but did not like the offer is not a bad lead. Rename or switch off either event with `META_CAPI_QUALIFIED_EVENT` / `META_CAPI_JUNK_EVENT` (empty string disables). Instant Form leads send separate `CRM_*` events (next section), which these two variables do not affect. Migration `20261021_000002_simplify_lead_statuses` moves leads off the removed statuses (Negotiation and Booking Pending → Site Visited, Unresponsive and Nurture → Contacted, Lost → Not a Fit) and rebuilds the enum; production applies its exported SQL by hand.

### Meta Instant Form leads

Leads from Meta Instant Forms (Lead Ads) are saved to the CRM automatically and get exactly the same treatment as a website enquiry: the new-lead CRM app notification with **Send brochure** and **WhatsApp**, the 30-minute and 2-hour uncontacted reminders, the repeat-enquiry check, and **Meta paid ads** in Reports (campaign › ad set › ad). They show as *Paid — Meta ads · Meta instant form*.

- **How:** Meta calls `/api/meta/leadgen` (a `leadgen` webhook) with the lead's ID. The app checks Meta's signature, fetches the answers from the Graph API with its own Page token, and creates the lead (`src/lib/meta-leadgen.ts`). A backup sync checks the Page's forms every 10 minutes for the last 48 hours and saves anything a webhook missed. `metaLeadId` is unique, so a lead is never saved twice.
- **Project:** add a **hidden field** to the form named `project` (or `project_name`) with the project's title or slug as its value, e.g. `project = Tulip Comforts`. Without it, the project is read from the **form name** instead (e.g. *Tulip Comforts – Nov 2026*). Either way, the longest matching featured (or marketing page) title wins. If nothing matches, the lead is still saved without a project, and an unmatched `project` value is kept in **Notes** so the typo is easy to spot.
- **Answers:** name, phone and email go to their fields; a question mentioning budget goes to **Budget**, one mentioning unit/bed/size to **Interested in unit**, and every other answer is kept word for word in **Notes**.
- **Meta signals:** form leads send CRM funnel events with their `lead_id` to the same dataset as the website (`src/lib/meta-crm-funnel.ts`): `CRM_NewLead` when saved, then `CRM_Qualified`, `CRM_SiteVisited` and `CRM_ClosedWon`. A skipped stage is filled in, so Contacted → Site Visited sends both `CRM_Qualified` and `CRM_SiteVisited`. Invalid / Junk sends `CRM_Disqualified`; Not a Fit, Site visit Pending and the early stages send nothing. Website event names are unchanged. If an event fails, the lead's **Delivery log** shows why. A failed funnel stage is tried again when the lead next reaches a later stage; a failed `CRM_NewLead` is also tried again if the lead is marked Invalid / Junk. `sent` means Meta received the event, not that it matched a lead.
- **Events Manager funnel:** order it `CRM_NewLead` → `CRM_Qualified` → `CRM_SiteVisited` → `CRM_ClosedWon`, remove `CRM_Disqualified` and all website events, and choose `CRM_Qualified` as the optimisation target. If `META_GRAPH_VERSION` is set in Railway it overrides the default (`v27.0`).

**One-time setup (Meta)**

1. In [developers.facebook.com](https://developers.facebook.com), create a **Business** app owned by the Lateef Properties Business Manager (the same business that owns the Page).
2. Business Settings → **System users**: give the system user the app and the Page, then **Generate token** for the app with `leads_retrieval`, `pages_show_list`, `pages_read_engagement`, `pages_manage_metadata`, `ads_management` and `pages_manage_ads` (add these permissions to the app first, or they will not be offered). Use that token to get the Page's own token (`GET /me/accounts` → the Page's `access_token`) and set it as `META_LEADGEN_PAGE_TOKEN`.
3. Railway variables: `META_APP_SECRET` (app → App settings → Basic), `META_LEADGEN_VERIFY_TOKEN` (any long random string), `META_LEADGEN_PAGE_TOKEN`, `META_PAGE_ID`. Redeploy.
4. App → **Webhooks** → Page → callback `https://lateefproperties.com/api/meta/leadgen`, verify token as above → subscribe to **leadgen**. Then subscribe the Page to the app (`POST /{page-id}/subscribed_apps?subscribed_fields=leadgen` with the Page token).
5. If the Page uses **Leads Access Manager** (Business Settings → Integrations → Leads Access), give the app access.
6. Test with Meta's [Lead Ads Testing Tool](https://developers.facebook.com/tools/lead-ads-testing): the test lead should appear in the CRM within seconds and notify the app.

Production needs migration `20261126_000000_meta_lead_id` (one column and a unique index on `leads`), applied by hand like the others.

### CRM notifications and reporting

New-lead CRM app notifications offer **Send brochure** and **WhatsApp** actions when the lead has the required details. WhatsApp opens a blank chat and marks New leads as Contacted; later stages and terminal outcomes stay unchanged. Opening chat does not confirm a message was sent or answered, and does not record a brochure send. Both notification actions use signed links without requiring an admin login.

The leads dashboard, activity timestamps, CSV timestamps, and date filters use Pakistan time (PKT, UTC+5). The CRM Reports page and leads CSV count every lead and brochure open in range (no row caps); invalid from/to dates are ignored. The leads CSV writes times as PKT YYYY-MM-DD HH:mm, starts with a UTF-8 BOM, prefixes formula-like cells with an apostrophe, and writes phone numbers as apostrophe-prefixed text so the + and leading zeros survive in Excel. The e2e suite checks CRM chat actions and timezone rendering with owner notifications and CAPI disabled.

### CRM data in Claude Desktop (read-only)

`GET /api/crm/insights` returns lead outcomes (status, reason, project, Meta campaign / ad set / ad, brochure engagement) through the same loader as the Reports page, so the numbers match. It never returns names, phone numbers, emails or IPs; conversation notes are opt-in with phone numbers masked. It is protected by a `CRM_INSIGHTS_TOKEN` bearer token (at least 32 characters) and answers 404 while that variable is unset. `tools/crm-mcp` is a dependency-free MCP server that lets Claude Desktop query it; setup is in [tools/crm-mcp/README.md](tools/crm-mcp/README.md). Unit tests: `node --test tests/unit/lead-insights.test.mjs`.

## Useful Resources

- **Blog post about this template**: [Read here](https://funkyton.com/payload-cms/)
- **Official Payload Documentation**: [Read here](https://payloadcms.com/docs)

<p align="center">
  <a href="https://funkyton.com/">
    A template by,
    <br><br>
    <picture>
      <img alt="FUNKYTON logo" src="https://res-5.cloudinary.com/hczpmiapo/image/upload/q_auto/v1/ghost-blog-images/funkyton-logo.png" width=200>
    </picture>
  </a>
</p>


## Marketed project amenities

Marketed projects use a simple **Available Units** list with **Name**, **Type**, and **Area (sq ft)**. Type is the public configuration label (include `(Duplex)` when applicable); Name is an optional internal unit label. Rows drive the hero availability line and enquiry dropdown in CMS order. Detailed unit pricing and payment-plan inputs are only available on organic Featured Projects.

Before deploying this simplification, apply `20260926_000001_marketed_available_units`. It copies existing marketed units into the simple list, preserving names, duplex labels, areas, and the previous hero order. Legacy pricing/payment-plan data is retained in the database but no longer exposed by the marketed-project CMS. Apply the migration against the intended database before building; Railway does not run it automatically.

In **Marketing > Marketed Projects**, add amenities to show the same amenities section used on organic project pages. The marketed page order is hero, gallery, amenities, location, builder, registration CTA, footer. Empty amenities are hidden; content is managed independently from the organic project.

Schema: migration `20260926_000000_marketed_project_amenities` adds the amenities table and leaves existing project content unchanged. `corepack pnpm payload migrate` applies it on fresh/e2e databases only; production is updated by hand with a scoped, backed-up script (see [Database schema changes](#database-schema-changes-production-is-applied-by-hand)). Railway does not run migrations.

## CRM conversation notes and follow-up reminders

### Mobile CRM (Android)

The **Brochures** tab lists leads whose personal brochure links were opened in the past seven days, newest activity first. Each card shows the open count, recorded foreground reading time, last-opened time in PKT, and a **Repeat viewer** badge for multiple opens within that window. Expand **Visit durations** for individual visits or tap the name to open the lead. Missing durations are labeled as not captured; shared links are attributed to their owning lead.

Open `/leads-dashboard` for the mobile-first CRM. In Chrome on Samsung, sign in with your existing CMS account and tap **Install app** (or use Chrome's **Add to Home screen > Install app**). The installed **Lateef CRM** opens directly to your leads. It uses the existing backend and database, with no separate app server or store account. The CRM has its own layout without the public website navigation or marketing trackers.

**Add lead** asks only for name, phone, project, and WhatsApp/Call/Referral. Phone numbers are normalized with Pakistan as the default country. The server fills the project name/slug, acquisition relationships, manual conversion surface, and brochure assets via the existing lead hooks. Calls retain `source=call` and use the existing `manual` acquisition category; WhatsApp and referrals use their matching categories. The mobile lead forms use the existing lead schema; app notifications require the migration below.

Open a lead to change its status using the pinned control, edit contact details/current interest/closed project, call or open WhatsApp, prepare a brochure, and keep notes and reminders. The original acquisition project is preserved when current interest changes. Search and project/status/source filters are on the lead list; existing reporting and CSV export remain under **Reports**. New CRM app lead and brochure-open links go directly to the mobile lead record.

CMS login sessions now last up to 30 days, including admin sessions. The CRM refreshes valid sessions while in use; expired sessions require sign-in. Sign out on shared devices. Each account can be signed in on at most **2 phones/tablets** at a time; a third phone/tablet sign-in is blocked with a message to sign out elsewhere first. Laptops and desktops (including `/admin`) never count and are never blocked. Device class comes from the browser user agent; iPads that report a Mac user agent are recognised by the CRM login form's touch hint (an iPad signing in through `/admin` counts as a computer). Only live sessions count, so signed-out or expired ones free their slot. **Notifications > Signed-in devices** (`/leads-dashboard/devices`, also usable from a laptop) lists your own signed-in phones/tablets with a **Sign out** button each, which ends that session and removes that device's notifications. Phone/tablet sessions that existed before this change are not counted until they sign in again. The scoped service worker does not cache lead data or API responses; viewing and saving records requires internet access. The installed CRM receives Web Push notifications directly. Open **Notifications > Enable notifications**, allow Chrome/Android permission, then use **Send test**. Each device opts in separately; **Disable** and **Sign out** remove its subscription. Sign out always completes: the browser unsubscribes locally and signs out even if the server cannot be reached, and the server also drops the subscription tied to the ended session. Enabling notifications (or reopening the CRM) after a different account signs in on the same phone moves that phone's alerts to the new account. New-lead notifications include **Send brochure** (when a brochure and phone are available) and **WhatsApp** actions. Expand the Android notification to see its buttons. Browser/OS delivery depends on connectivity and notification settings; a push-service receipt does not prove the phone displayed it.

Apply migrations `20260928_000000_crm_push` and `20260928_000001_lead_notification_queue` before deploying (by hand in production; see [Database schema changes](#database-schema-changes-production-is-applied-by-hand)). VAPID keys are generated once in the private `crm_push_settings` database record; subscriptions are stored in the private `push_subscriptions` collection. Both deny public/admin API access; the authenticated CRM endpoint exposes only the public key. Back up this database record with the database: losing the key pair requires devices to enable notifications again. No additional push provider account or subscription is needed. Existing NTFY environment variables are unused and may be removed. Set `CRM_PUSH_DISABLED=true` to suppress notifications in tests/local environments.

New-lead alerts now use a PostgreSQL queue reconciled from committed leads every 30 seconds, rather than a detached save hook. Unique event keys and leased claims survive restarts and coordinate replicas. The worker confirms display through a signed receipt after the service worker successfully calls `showNotification`. This confirms app display, not human reading or audibility. Devices without a receipt retry every five minutes for up to 24 hours; confirmed devices are excluded, and a device is tried at most 3 times per alert before it is treated as done, so one dead phone cannot keep an alert retrying. A subscription the push service permanently rejects (401, 403, 404 or 410) is deleted; 400 and 5xx responses are retried. Each event has a stable notification tag, so retries replace the same alert instead of stacking duplicates. Queued pushes have a five-minute TTL to limit stale delivery. Keep the Railway service running; Android notification permissions and battery restrictions still affect delivery.

**Automatic reminders for New leads** are enabled by default and can be toggled in the CRM's Notifications panel or CMS CRM Settings. New leads get a reminder at 30 minutes and another at 2 hours from creation, only if their current status is still New (stored as `unqualified`). Leads added by hand with **Add lead** (conversion surface `crm-manual`) get no New Lead alert and no automatic reminders. The migration records a durable cutoff; pre-existing leads are excluded. These do not overwrite manually scheduled follow-ups. If the server resumes after both deadlines, only the two-hour reminder sends. Status is checked again before each delivery attempt; already in-flight notifications cannot be recalled. Expired or cancelled events remain recorded for diagnosis.

**Add lead** accepts both featured projects and marketing-page projects, including standalone projects without a featured listing. Manual WhatsApp, Call and Referral enquiries retain the selected project's identity and brochure assets; marketing pages with a linked featured project also retain that relationship.

Checks: `corepack pnpm exec node --test tests/unit/crm.test.mjs tests/unit/crm-push.test.mjs` and `corepack pnpm test:e2e`. The e2e suite includes standalone marketing-project manual entry, 360px featured-project entry, status/contact/closed-project edits, generated attribution, search, manifest, and overflow checks.

For SQL-level queue verification, set `CRM_QUEUE_TEST_DATABASE_URI` and run `node tests/integration/lead-notifications.mjs`. It uses temporary tables inside a rolled-back transaction and mocks push delivery.

Brochure-page opens and reopens send a CRM app alert on every recorded visit, with no cooldown. The former `BROCHURE_REOPEN_COOLDOWN_MINUTES` and `BROCHURE_REOPEN_COOLDOWN_HOURS` environment settings are no longer used. Sending a brochure from the CRM records the send and advances the status, but no longer sends a "Brochure Sent" alert.

Open a lead from `/leads-dashboard` to keep conversation pointers in **Conversation notes** and choose **Set a reminder**. New and existing leads start with **No reminder**. Select a future date/time and save; choose **No reminder** and save to cancel. A lead with a reminder stays in the **Follow-ups** tab and the "Follow-ups due" count, overdue ones first and marked **Overdue**, until someone presses **Mark contacted** (on the lead's follow-up section or its Follow-ups card), sets a new reminder date, or chooses **No reminder**. Mark contacted clears the reminder and moves a New lead to Contacted; it never moves a status backwards. If a reminder is not marked contacted within 2 hours of its time, one repeat push ("Second reminder: follow-up overdue") is sent; after that the lead just stays Overdue in the list. The dashboard uses Pakistan time (PKT, UTC+5); the CMS admin date picker uses the browser timezone. The same fields are editable in **CRM → Leads**. Original enquiry notes are kept separately.

Reminders use the CRM devices that have enabled notifications. With no subscribed devices, reminders remain pending and retry. Set `NEXT_PUBLIC_SERVER_URL` to the public site URL for notification links. The running Next.js server checks Postgres every 30 seconds, including immediately on startup. No browser needs to stay open. Keep the Railway service running (disable sleeping/serverless suspension); reminders overdue during downtime are delivered when it restarts. This timer requires a long-running Node server, not a request-only serverless deployment. Failed deliveries retry after five minutes and stop 24 hours after each reminder (or repeat) was due; the lead records Pending, Sent, the last delivery error, or that retrying stopped. Database leases coordinate replicas. A crash after the push service accepts a notification but before its receipt is saved can cause a duplicate on retry. Cancellation cannot recall an already in-flight notification.

Schema: migration `20260924_000000_lead_follow_up` adds nullable fields and an index without scheduling existing leads. `corepack pnpm payload migrate` applies it on fresh/e2e databases only; production is updated by hand with a scoped, backed-up script (see [Database schema changes](#database-schema-changes-production-is-applied-by-hand)). Railway does not run migrations. Migration `20261021_000000_crm_followups_devices` adds the repeat-reminder timestamp, per-device alert attempts, the session link on push subscriptions and the private `crm_devices` table for the phone/tablet limit; for production, after a database backup, set `NODE_ENV=production` and `APPLY_CRM_FOLLOWUPS_DEVICES=true` and run `corepack pnpm payload run scripts/apply-crm-followups-devices.ts`. It backs up the affected schema and records under `tmp/crm-followups-devices-release`, applies only this additive migration in one transaction, and records it in `payload_migrations`.

Verify with `corepack pnpm test:follow-up`, `node --test tests/unit/crm-devices.test.mjs` and `corepack pnpm test:e2e`. The e2e suite keeps real CRM push delivery disabled; delivery outcomes, the repeat reminder and rescheduling are covered by isolated unit tests. The e2e suite checks Mark contacted and the 2-phone limit with its own user, signing every session out.

## Payment Plan Studio (admin only)

Open **Payment Plan Studio** from the CMS dashboard, or visit `/internal/payment-plans` after signing in. Both the page and `POST /api/admin/payment-plan/pdf` require an authenticated CMS `users` account. Existing CMS users are administrators; this project does not have a separate staff-role system.

1. Select a Featured Project and unit to load the configured payment heads and builder defaults.
2. Set the base price, named extra charges and discounts in PKR.
3. For each charge choose **In regular schedule** or **Separate payment**. A separate parking payment due in month 6 increases the final price once without changing the regular schedule.
4. Edit payment names, amounts, counts and timing. **Enter an amount** preserves that amount; **Calculate for me** allocates the remainder across selected payments. Down payment and possession use PKR amounts in the studio.
5. Review the remaining balance and export the shared branded PDF. Export is blocked for invalid or unbalanced plans. Optional buyer details appear on the PDF.

Drafts are held in the current browser tab only, and are lost on reload or navigation. Switching project/unit asks before replacing the draft. Studio changes do not modify public project prices or builder defaults. Studio exports do not write leads or send advertising events. Duration is descriptive; existing payment dates and counts are edited explicitly. Month 0 means signing, or construction completion for an undated milestone.

The public calculator uses the same plain-language amount choices. Its existing `locked` storage field is retained for compatibility and means an entered amount; there are no lock/unlock controls. Preview and PDF share the selected unit identity, calculation mode and project limits. Calculated payments can differ by a paisa for exact rounding; entered amounts are preserved. With no calculated installment or milestone available, an unallocated balance is reported instead of silently changing down payment.

### Schema change before deployment

Apply migration `20260911_000000_payment_plan_frequency` to an existing database before deploying this change. It adds the `HalfYearly`, `Mixed`, and `None` values to the payment-plan lead frequency enum. It does not rewrite historical records. Railway deployments in this repository do not automatically run migrations; the additive statements for an existing (production) database, applied by hand after a backup, are:

```sql
ALTER TYPE "enum_payment_plan_leads_installment_frequency" ADD VALUE IF NOT EXISTS 'HalfYearly';
ALTER TYPE "enum_payment_plan_leads_installment_frequency" ADD VALUE IF NOT EXISTS 'Mixed';
ALTER TYPE "enum_payment_plan_leads_installment_frequency" ADD VALUE IF NOT EXISTS 'None';
```

### Verification

Corepack is pinned to pnpm 10.11.0 in `package.json` to keep local commands consistent.

```sh
corepack pnpm test:payment-plan
corepack pnpm exec tsc --noEmit --incremental false
corepack pnpm test:e2e
```

The unit suite covers allocation invariants, rounding, project constraints, Auto DP PDF parity and separate charges. The Docker/PostgreSQL Playwright suite includes the admin-only route, price adjustments, PDF download, public amount choices and stable unit selection alongside onboarding, seeding and comments. It requires Docker and Playwright Chromium (`corepack pnpm exec playwright install chromium`). Test-server environment overrides disable Meta CAPI and CRM push delivery.

Website enquiries and payment-plan PDF leads are stored in the native CRM. Privyr forwarding has been removed, including from PDF requests. `PRIVYR_WEBHOOK_URL` is no longer read and can be removed from deployment settings. Existing Privyr history fields are retained but hidden in the admin.

### CRM lead labels and WhatsApp brochures

Lead cards, client records, reports, CSV exports and lead/reminder notifications display the project, acquisition channel (for example Paid - Meta ads or Organic - Google search), and the form or download used. Historical source tags remain stored unchanged. A marketing page alone does not prove paid acquisition: missing attribution displays as Source not recorded, and direct visits remain distinct from organic search. The CRM **Reports** page groups by project instead: each featured project, then **General enquiry (website)**, then **Other (old listing leads)**, using the project that acquired the lead. Within that, leads break down by source: **Meta paid ads** (campaign › ad set › ad, read from `utm_campaign`, `utm_term` and `utm_content` on the ad URL, or the instant-form ad name), **Google search & website** (organic/SEO, Google Ads, direct visit, link from another website), **Referral** (people), **WhatsApp** and **Other**. The form a lead used is left off the report and kept in the CSV. Periods: today, yesterday, last 7 days, this week (from Monday), this month, last month, all time, or custom dates with times (PKT). **Download PDF** produces a report with the same filters: totals, by project and by source, then a lead details section (name, phone, project, source, status, CRM and enquiry notes) on its own page. It contains buyer phone numbers, so share it accordingly.

On Android, the mobile CRM brochure button links directly to WhatsApp Business with the prepared message, with a WhatsApp website fallback if the app cannot open. Desktop and iPhone retain the website link. The action is logged through the existing authenticated endpoint; the user still reviews and taps Send in WhatsApp. Chrome controls app-launch confirmation, so a physical Android check is needed to confirm the device-specific experience. Notification brochure actions also use the Android intent when the request identifies Android.

Label, notification and Android-link regression checks: `node --test tests/unit/lead-labels.test.mjs tests/unit/follow-up.test.mjs`. Run `corepack pnpm test:e2e` for the full CRM, onboarding, seeding and comment workflow.

### CRM payment schedules

Open a client record in `/leads-dashboard` and choose **Make schedule**. Select a project/unit, enter negotiated terms, and explicitly **Save schedule**. Each client can have multiple named schedules. Changed saves create immutable revisions with the staff member, discussion note, buyer details and calculation settings; unchanged saves are deduplicated. Open revision history to review earlier terms or save them as a new revision. A stale tab cannot replace a newer revision. Downloads do not save changes or create marketing leads.

The installment duration counts monthly payments, independently of signing. With a 60-month duration and start month 3, monthly payments run from month 3 through month 62. Quarterly, half-yearly and yearly payments fall due at the end of each 3-, 6- or 12-month period of that window: quarterly at months 5, 8 … 62 (20), half-yearly at 8, 14 … 62 (10) and yearly at 14, 26 … 62 (5). The editor shows the derived count. Schedules saved before this timing (settings without `cadence: 2`) keep the earlier rule — first payment one full interval after the start, `floor((duration - 1) / interval)` payments — so viewing or exporting them reproduces what was sent; the first edit in the Studio applies the current timing to the new revision. Moving the start month shifts dates without shortening that window. Down-payment installments and separate extra charges retain their individual due months. Milestones display their completion condition without month labels; possession follows all other payments without a month label.

Both **Download complete PDF** and **Download summarized PDF** include buyer details, unit type, base price, charges, discounts, the utility-documentation disclaimer and the unit's CMS `flatLayout` attachment when available. The summary groups only installments, showing amount × count and exact totals (including paisa rounding). PNG/JPEG/WebP and other Sharp-readable layouts are normalized to PNG; uploaded PDF layouts are appended intact. Layout downloads are limited to 20 MB and PDF layouts to 20 pages; an unavailable layout fails the export rather than silently omitting it. Every page of the final file, including appended layout pages, is numbered `n / N` after merging. The layout page shows the project, not the client. The summary lists rows by start month. Revision notes are internal and never appear in a PDF. Generated dates are Pakistan time. Only settings and media references are stored, never generated PDFs or duplicate layout files.

For units with a CMS `loanAmount` (for example Saima Elite Enclave), the Studio offers an **Include loan** switch, off by default. The amount is read-only: the server takes it from the CMS unit when exporting an unsaved plan or saving a revision, and stores it with the on/off choice. Viewing or exporting an unedited saved revision uses its stored amount, so it stays exactly as sent even if the CMS loan later changes. With the loan included, the schedule allocates the final payable price minus the loan, the CRM PDF shows "Loan amount: PKR X – payable when demanded by the company." and the price breakdown lists the loan and the total including it. The public calculator keeps its own loan wording. Concurrent saves of the same revision return 409 ("Someone saved a newer version of this schedule – reload to see it."); a saved revision that can no longer be read shows **Needs review** instead of breaking the client page.

**Before deployment:** migration `20261012_000000_lead_schedules` adds `lead_schedules` and `schedule_revisions`; it must be applied before starting this version. On fresh/e2e databases `corepack pnpm payload migrate` applies it; production uses the scoped script below, never `payload migrate`. No new service or environment variable is required. Collection writes are restricted to the authenticated CRM save endpoint; history is loaded on demand and paginated. Existing `/internal/payment-plans` remains available for standalone drafts.

Verify with `corepack pnpm test:payment-plan`, `corepack pnpm exec tsc --noEmit --incremental false`, and `corepack pnpm test:e2e`. The E2E workflow covers save/reopen/history, stale edits, authentication, mobile layout, both PDF modes and both image/PDF unit layouts.

For production (and any installation with older manually applied migrations), take a database backup, then set `NODE_ENV=production` and `APPLY_LEAD_SCHEDULES=true` and run `corepack pnpm payload run scripts/apply-lead-schedules.ts`. It backs up affected schema/records under `tmp/lead-schedules-release`, applies only this additive migration transactionally, and records it in `payload_migrations`. It does not run older pending migrations.

#### Deleting leads

A lead is deleted from its CRM record with **Delete lead**. The CRM first checks what is linked. Saved payment schedules (and all their revisions) are deleted with the lead, after a prompt that says how many there are. A linked finance deal gets a separate prompt: finance records are never deleted with a lead; the deal stays in Finance with its lead link cleared. Staff without finance access cannot delete a lead linked to a finance deal and are told to ask a finance admin, without seeing the deal. The lead, schedules and revisions are deleted in one transaction. `/admin` refuses to delete a lead that has a schedule or finance deal and points to the CRM. Deleting a staff user who saved schedule revisions keeps the revisions, shown as by a "Former staff member".

Schema: migration `20261021_000001_lead_delete_rules` sets `lead_schedules.lead_id` and `schedule_revisions.schedule_id` to `ON DELETE CASCADE`, and makes `schedule_revisions.created_by_id` nullable with `ON DELETE SET NULL` (previously NOT NULL with SET NULL, which made both deletes fail). It changes constraints only, no rows. For production, after a database backup, set `NODE_ENV=production` and `APPLY_LEAD_DELETE_RULES=true` and run `corepack pnpm payload run scripts/apply-lead-delete-rules.ts`; it backs up the affected schema and rows under `tmp/lead-delete-rules-release`, applies the change in one transaction, verifies the resulting constraints and records the migration.

### Private finance management

`/finance` runs inside this Next.js/Payload application, on the existing PostgreSQL database and Railway service. It adds no paid service, hosting instance, subscription, application dependency, or environment variable.

Finance includes Overview, Deals, Receivables, Commission Payments, Expenses, Reports and private CSV exports. Mark a CRM lead Closed Won, then choose **Finance · Record closed deal** to prefill their contact details. Alternatively add a deal directly and enter the client manually. Choose a featured project and unit type (saved configuration, area and editable sale price autofill), or choose **Other property / listing / brokerage** and enter the property and unit type. Enter sale value, optional booking amount, the commission amount and expected receipt date. No client installment, percentage or milestone tracking is required.

**Before deployment:** migrations `20261002_000000_finance` and `20261003_000000_simple_finance` must be applied. `corepack pnpm payload migrate` applies them on fresh/e2e databases only; production is updated by hand with a scoped, backed-up script (see [Database schema changes](#database-schema-changes-production-is-applied-by-hand)). Railway does not apply migrations. The additive migration must run before starting this version, because the user schema gains permission fields. It grants finance access/administration only to the oldest existing user; verify that this is the intended owner. First-user onboarding grants the first account these permissions on a new installation. The migration is repeatable and its automatic down migration intentionally refuses to drop financial data. Publish to `staging`; a human merges to the production branch.

**Permissions:** `financeAccess` permits finance reads/writes; `financeAdmin` additionally permits granting permissions and managing other users. Other users can update their own profile but cannot grant themselves finance access, edit another user's credentials, create users, or delete users. The existing first-user onboarding endpoint is preserved. Finance pages, server actions, collection REST/GraphQL access and exports enforce authorization on the server. Public page requests go to the existing Payload login; authenticated unauthorized page requests receive not-found, and APIs/exports reject access. Finance responses are private/no-store and noindex. No finance data is added to public CRM/Meta feedback payloads.

**Payments and receivables:** commission is the amount entered on the deal. Outstanding is commission minus non-void receipts, with a minimum of zero. Record the full payment, or enter a partial payment and the next expected date. The entire remaining balance automatically appears in that month's receivables; no separate schedule entry or payment matching is needed. Change the expected date directly from a deal when needed. Dates and overdue detection use Pakistan time. Fully paid and cancelled deals have no receivable; actual cash history is preserved. Overpayments are flagged for review. The dashboard's outstanding balance is all-time; other cards follow the selected closing or payment period. The Deals and Receivables tabs show all dates by default, so overdue commission from earlier months is always visible; choose a month or date range to narrow them.

**Expenses and reports:** expenses can be linked to any deal, including brokerage deals, or recorded as general business expenses such as Meta Ads. Property reports include featured and other properties; general expenses remain separate. An expense linked to a deal is attributed only through that deal, so moving a deal to another property moves its expenses with it and never counts them twice. Net cash is actual commission received minus expenses paid. Monthly receivables show the unpaid balance by its expected date.

**Existing records:** the simplification migration preserves old tables and history, converts percentage commissions to their existing monetary amount and carries forward an expected date where available. Legacy schedules and trigger fields are hidden from the normal editor. Existing balances without an expected date appear under Needs attention. The four finance collections remain in the schema for compatibility, but new receivables are derived from deals rather than entered into the legacy schedule collection.

**Integrity and audit:** posted amounts and financial relationships are immutable; correct mistakes by voiding with a reason and recording a replacement. Voids cannot be reversed. Finance users can delete erroneous payments or expenses, which recalculates totals. Deleting a deal also deletes its linked receipts and legacy schedules in the same transaction; its expenses are kept, unlinked, with the deal's featured project copied onto them so property reports still count them (an Other-property deal's expenses become general expenses, with the property and client noted on the expense). A confirmation explains this. Cancel deal stops receivables while retaining cash history. Server-assigned authors, timestamps and unique submission keys preserve attribution and prevent duplicate retries. Receipts must be greater than zero; amounts use at most two decimal places. Updating the next expected date with a receipt uses the same Payload transaction. Finance does not upload attachments into the public media collection.

**Backups:** the four finance tables, their relationships and the two user permission fields are included in a full PostgreSQL database backup. Use the existing database backup/restore workflow and verify its schedule in Railway; this implementation does not enable or assume a paid backup feature. CSV downloads provide independent ledger copies, include voided records and audit columns, and neutralize spreadsheet formula prefixes. Dates export as Pakistan-time YYYY-MM-DD and created/updated timestamps as PKT YYYY-MM-DD HH:mm; files start with a UTF-8 BOM so Excel shows Urdu names correctly. CSV files do not replace a transactionally consistent database backup.

**Verification:** `corepack pnpm test:finance` runs focused authorization, input and audit tests. With a disposable localhost database whose name ends in `_e2e`, `corepack pnpm test:finance:db` exercises the migration and calculations in a rolled-back PostgreSQL transaction. `corepack pnpm test:e2e` retains the Docker PostgreSQL flow and checks onboarding, CRM, comments, finance permissions/session expiry, calculations, CSV and quick forms. Its setup initializes the empty local test schema before the production build. When USE_LOCAL_SEED_MEDIA is enabled against a localhost database ending in _e2e, media stays local and S3/R2 uploads are disabled; production storage is unchanged. `corepack pnpm lint` now invokes ESLint directly with `eslint.config.mjs`, as required by Next.js 16. No dependency version changes were needed.

### Project funding, advertising charges and commission distribution

Finance also tracks who funds each project's advertising, what the ads actually cost, and how each deal's commission is shared. It is for a single operator: participants (investors, referrers, and you, marked "This is me") are records, not logins, and there is no approval workflow.

**Using it:** Finance looks and works like the CRM: cards instead of wide tables, and a bottom bar with **Home · Deals · + Record · Projects · Money**. Home shows cash, commission still to come, what is owed to people, a To do list and payments coming in. **+ Record** is the one place to enter anything (commission received, pay out / withdraw, new deal, ad spend, money from an investor, expenses, transfers, statements); pick the tile, then the deal or project. Forms prefill what is known (the only account, the owed amount, the only recipient, today's date) and fold optional details under *More options*.

- **Commission received** (from Record or the deal page) asks only the amount, date and account, plus *what happened to the money*: kept in the account, or **already withdrawn / paid out**, which records the matching payouts in the same step. A part payment asks for the next expected date.
- **Who gets the commission:** a new deal copies the project's default split; with no default (for example an other-property deal) it starts as *All mine (100%)* once you have added yourself as a person with "This is me". A deal without a split shows a one-tap *All mine (100%)*.
- An older receipt saved without an account shows *Which account did it go into?* on the deal; it can be set once.

- **Projects** (`/finance/projects`) lists Featured Projects and standalone Marketed Projects automatically, using private accounting records independent of public visibility. Each project has its own funding percentages, a default commission split and optional named presets (e.g. a referral split). Each table must total exactly 100%, and funding and commission percentages are independent. The planned daily budget (PKR 5,000 by default, for the whole project across all its ads) is editable and is a plan, never spending.
- **Campaigns** sit under a project: name, optional Meta campaign ID, start date/time (PKT), optional end, planned daily budget, optional funding target, active/completed.
- **Funding** entries: contribution received (adds cash), promised funding (no cash), refund (cash out, limited to that person's cash-backed balance in that project), documented adjustment (no cash), and opening balance for migration. Funding is never commission income.
- **Advertising charges** (`/finance/ad-charges`): enter the actual bank debit and one or more campaign lines with their Meta amounts. *Additional bank charges/taxes* = debit − Meta amounts (not labelled as confirmed tax), shared by Meta amount; each campaign's cost is then split by its project's funding percentages at posting time. Allocations use integer paisa and largest-remainder rounding, so they always add back to the debit exactly. The form previews the split before saving. Duplicate references, negative differences, out-of-date campaigns and completed campaigns are flagged.
- **Balances:** per participant per project, balance = contributions − allocated costs − refunds ± adjustments. Someone who runs out keeps being charged their share and goes negative (shortfall flag); nobody else is charged extra. Positive balances are shown together with how much the project's own cash actually backs. A project's deficit is never covered by another project's money, even in a shared bank account; a debit that already happened is still recorded and shown as a deficit.
- **Deals:** a new deal snapshots the project's default commission split; change it on the deal (project default, referral, or custom, with an optional originating campaign) with a reason. Saved splits and posted charges are never recalculated when project rules change.
- **Commission:** distributable = commission received − this deal's explicit pre-distribution expenses (such as an external broker fee), floored at zero and applied cumulatively, so a deduction is never taken twice across partial receipts. Advertising is never deducted from commission. Unpaid deductions are reserved without moving cash. Entitlements are not payouts: record each payout (date, recipient, amount, account, method; reference and proof optional). Paying yourself from the business account reduces its recorded cash and your unpaid balance, and is not an expense. An expense added after payouts is flagged as an overpayment; completed payouts are not rewritten.
- **Accounts** (`/finance/accounts`): bank, cash, and cards that settle later. Card charges post to the card; paying the card off is a *card settlement* transfer, never a second expense. Balances are **recorded** balances, compared with statement balances you enter. Recorded cash is broken down by purpose: each project's advertising pool, commission retained pending distribution, general spending, and opening amounts (yours, other, or unclassified). The existing bank balance is never assumed to be yours.
- **Corrections:** funding, charges, payouts and transfers cannot be deleted. Void them with a reason (they stay in the ledger, excluded from totals) and re-enter. Receipts and expenses posted to an account must also be voided rather than deleted. Every create, change and void is in `finance-audit-log` with old/new values, user, time and reason. Proof attachments go to the private `finance-files` collection (random file names, R2 prefix `finance-private`, readable only with finance access), never the public media library.
- **Reports:** project, participant, deal and account-reconciliation CSVs (with `from`/`to` dates; activity in the period, balances as of the end date) are on the project, participant, deal and accounts pages. Each project also offers **Download project report (PDF)** beside its CSV. The branded PDF uses the same complete report data, Pakistan-time dates and finance permissions, with confidential page footers. `/finance/export?kind=project-report&project=<id>&format=pdf` accepts the same optional `from`/`to` dates. Rules and linked deal commissions are current; activity and funding balances follow the selected period. Review PDF content and pagination with `node scripts/review-finance-project-pdf.mjs`. Raw ledgers export as `kind=funding`, `ad-charges`, `payouts`, `transfers` and `audit`.
- **Existing records** are kept as they are and flagged: deals without a split, receipts/expenses without an account, and deal expenses not yet marked as deducted or not (they are not deducted until classified).

**Repeat enquiries (CRM):** leads are matched by normalised phone number only (`03…`, `92…`, `0092…` and `+92…` are the same number; valid international numbers keep their code; unrecognised numbers never match), never by name. Lead cards show a *Repeat enquiry* badge, a lead's record links the other enquiries, manual lead creation warns and lets you add the enquiry anyway, and `/leads-dashboard/duplicates` lists every repeated number. Nothing is merged or deleted automatically, and no conversion event is re-sent. WhatsApp leads stay manually entered; there is no WhatsApp API. Meta Instant Form leads arrive automatically (see "Meta Instant Form leads").

**Schema change:** migration `20261027_000000_finance_funding` adds the new tables and columns and fills `leads.phone_key`; it changes no existing finance record. It was generated from drizzle-kit's diff (`scripts/_print-schema-diff.ts`) and is repeatable. Production is updated by hand with `node --env-file=.env scripts/_apply-finance-funding-prod.mjs` (dry run, with JSON backups in `backups/`), then `--apply` (one transaction) **before** deploying this code.

**Verification:** `corepack pnpm test:finance-funding` (arithmetic, rounding and phone-matching acceptance tests) and, against a disposable localhost `_e2e` database with the current schema, `corepack pnpm test:finance-funding:db` (the same scenarios through the real collection hooks and ledger queries). `corepack pnpm test:e2e` covers the screens, forms, permissions, attachments, payouts, exports and repeat-enquiry warnings.


### Local preview with a shared, migrated database

Payload normally compares and pushes its schema in development. If startup waits at a create/rename prompt, requests can remain pending until that prompt is resolved. Apply reviewed migrations first; do not accept unrelated rename/drop suggestions against a shared database.

To start a preview against an already migrated database without automatic schema changes in PowerShell:

```powershell
$env:PAYLOAD_DB_PUSH = 'false'
corepack pnpm dev --webpack
```

The flag only disables development schema push; it does not apply missing migrations. Leave it unset for the normal isolated e2e database setup. The webpack option can be used to troubleshoot a stalled Turbopack development session.


### Buyer-facing project inventory

The public site serves property buyers and investors. `/properties` remains the project directory. Eligible projects include pre-launch, newly launched, under-construction and ready-to-move developments with available units. Standalone `property-listings` records remain in the database for history, but are excluded from anonymous access and public discovery. At the owner’s request, these redirect permanently to `/properties` (HTTP 308): every `/listings/...` URL (the three known retired listings and their variants keep their explicit rules first), the deleted Saim Residency article, `/projects/<slug>` for any project that is sold out, withdrawn, unpublished, deleted or never existed, and `/blog/<slug>` for any article that is unpublished, deleted or never existed. Unknown URLs elsewhere still return 404. Blog internal-link injection skips projects that are not publicly available.

`FeaturedProjects.salesAvailability` and `MarketedProjects.salesAvailability` control public eligibility. Existing records remain available until explicitly marked sold-out/withdrawn. Ready-to-move projects require `readyPaymentPlanConfirmed` before exposing the calculator. No finance collections or workflows are changed.

Search uses the published total unit prices and matches the price, unit configuration and duplex layout on the same unit. Budget ranges are half-open at PKR 15m, 25m and 50m, shared with the consultation form. Projects lacking unit prices fall back to their published starting price with a visible explanation; when all inventory lacks unit prices, the label becomes Starting Price Budget. Legacy minPrice/maxPrice URLs retain inclusive boundaries.

Before rollout, review the CMS edits in `docs/project-marketing-blog-audit.json` and `docs/buyer-content-review.json`. `corepack pnpm payload migrate` applies `20261008_000000_project_marketing` and `20261008_000001_project_marketing_content` on fresh/e2e databases; production uses the scoped script below. The latter edits exact service-claim text, unlinks retired listing URLs, makes the Saim Residency resale article a draft and adds a buyer guide as a draft. It preserves article URLs, publication dates and educational resale/rental discussion. The migration is repeatable and does not delete historical content. Railway does not automatically run migrations.

For production (or any database whose historical schema was applied manually), after backing up the database, run the scoped script:

```powershell
$env:NODE_ENV = 'production'
$env:APPLY_PROJECT_MARKETING = 'true'
corepack pnpm payload run scripts/apply-project-marketing.ts
```

This explicitly applies only the two project migrations. Do not run it as a routine local-preview command against production. The editorial changes were applied to production on 10 October 2026 after an explicit request and a content backup: 33 existing articles updated, the owner-deleted Saim Residency article skipped, and the buyer guide added as a draft. Existing publication dates and project/listing records were preserved.

Focused validation: `node --test tests/unit/project-search.test.mjs`. Run `corepack pnpm test:e2e` for project availability, retired routes, optional buyer fields and project attribution, alongside the existing onboarding/payment/CRM/finance checks. Keep tests on a disposable local database and disable notifications/CAPI. See `docs/buyer-site-review.md` for the current validation record.

### Fonts and reproducible builds

The public layouts use bundled Playfair Display and Poppins Latin WOFF2 assets via `next/font/local`. Build and browser font loading do not depend on Google Fonts requests. Keep the font assets and SIL licenses in `src/fonts` committed; see `src/fonts/README.md` for sources. Geist remains supplied by the existing `geist` package.

### Finance for marketed-only projects

Finance ? Projects includes standalone Marketed Projects automatically, even when they have no Featured Project. Set the funding percentages, add a campaign, then use **Ad Charges ? Record charge** to enter the Meta amount and actual bank/card debit. Contributions, campaign spending, participant balances, and CSV/PDF reports use the private accounting record; this never creates an organic listing.

A marketing page linked to a Featured Project when created shares that project's accounting. A standalone page that is linked later keeps its existing ledger separately so historical spending is never silently moved. Renaming a source updates its finance title; deleting a source preserves its accounting history. Finance project records are private and cannot be manually edited or deleted.

**Deployment:** apply migration `20261111_000000_finance_projects` before deploying this code. It backfills existing featured and standalone marketed projects, preserves existing advertising project IDs, and redirects advertising foreign keys. Deals retain their existing Featured Project associations. Run `node --env-file=.env scripts/_apply-finance-projects-prod.mjs` for backups and a dry run, then the same command with `--apply` for the transaction. Railway does not run this automatically. This migration deliberately refuses a destructive rollback once marketed-only financial history can exist.

Finance reminders recalculate from the ledger: recording funding clears covered shortfalls automatically. On the Finance overview, use **Mark resolved** with a resolution note for manually investigated issues. Resolution history retains the note, user and date and allows reopening. Resolving a reminder does not change balances; changed issue amounts or new charges raise new reminders. Deploy migration `20261118_000000_finance_issue_resolutions` before using this feature.

Production rollout for issue resolutions: take a full database backup, then run `node --env-file=.env scripts/apply-finance-issue-resolutions.mjs` to verify the migration in a rolled-back transaction. To apply only this migration in PowerShell, set `$env:NODE_ENV="production"` and `$env:APPLY_FINANCE_ISSUE_RESOLUTIONS="true"`, then run the same command with `--apply`. The script saves affected records and schema under `tmp/finance-issue-resolutions-release`, verifies the new schema, and records the migration in one transaction. Run it before publishing the code.
