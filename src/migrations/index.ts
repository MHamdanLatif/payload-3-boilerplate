import * as leadStarred from './20261224_000000_lead_starred'
import * as metaLeadId from './20261126_000000_meta_lead_id'
import * as korangiCreek from './20261119_000000_korangi_creek'
import * as siteVisitPending from './20261119_000001_site_visit_pending'
import * as financeIssueResolutions from './20261118_000000_finance_issue_resolutions'
import * as financeProjects from './20261111_000000_finance_projects';
import * as fourBedLounge from './20261108_000000_four_bed_lounge'
import * as projectMarketing from './20261008_000000_project_marketing';
import * as projectMarketingContent from './20261008_000001_project_marketing_content';
import * as simpleFinance from './20261003_000000_simple_finance'
import * as finance from './20261002_000000_finance'
import * as leadNotificationQueue from './20260928_000001_lead_notification_queue'
import * as crmPush from './20260928_000000_crm_push'
import * as paymentPlanFrequency from './20260911_000000_payment_plan_frequency'
import * as leadFollowUp from './20260924_000000_lead_follow_up'
import * as marketedProjectAmenities from './20260926_000000_marketed_project_amenities'
import * as marketedAvailableUnits from './20260926_000001_marketed_available_units'
import * as migration_20241125_222020_initial from './20241125_222020_initial';
import * as migration_20241214_124128 from './20241214_124128';
import * as migration_20260222_003500_payload_3_77_compat from './20260222_003500_payload_3_77_compat';
import * as migration_20260630_000000_add_listing_unit_type from './20260630_000000_add_listing_unit_type';
import * as migration_20260714_000000_add_leads from './20260714_000000_add_leads';
import * as migration_20260715_000000_add_blog_featured_cards from './20260715_000000_add_blog_featured_cards';
import * as migration_20260716_000000_leads_crm_fields from './20260716_000000_leads_crm_fields';
import * as migration_20260716_000001_link_opens from './20260716_000001_link_opens';
import * as migration_20260717_000000_send_file from './20260717_000000_send_file';
import * as migration_20260807_000000_brochure_dwell from './20260807_000000_brochure_dwell';
import * as migration_20260817_000000_is_duplex from './20260817_000000_is_duplex';
import * as migration_20260818_000000_lead_status_site_visit_closed_won from './20260818_000000_lead_status_site_visit_closed_won';
import * as migration_20260829_000000_builder_track_record from './20260829_000000_builder_track_record';
import * as migration_20260903_000000_marketed_projects from './20260903_000000_marketed_projects';

import * as leadSchedules from './20261012_000000_lead_schedules'
import * as crmFollowupsDevices from './20261021_000000_crm_followups_devices'
import * as leadDeleteRules from './20261021_000001_lead_delete_rules'
import * as simplifyLeadStatuses from './20261021_000002_simplify_lead_statuses'
import * as unitSoldOut from './20261024_000000_unit_sold_out'
import * as financeFunding from './20261027_000000_finance_funding'

export const migrations = [
  {
    up: migration_20241125_222020_initial.up,
    down: migration_20241125_222020_initial.down,
    name: '20241125_222020_initial',
  },
  {
    up: migration_20241214_124128.up,
    down: migration_20241214_124128.down,
    name: '20241214_124128',
  },
  {
    up: migration_20260222_003500_payload_3_77_compat.up,
    down: migration_20260222_003500_payload_3_77_compat.down,
    name: '20260222_003500_payload_3_77_compat',
  },
  {
    up: migration_20260630_000000_add_listing_unit_type.up,
    down: migration_20260630_000000_add_listing_unit_type.down,
    name: '20260630_000000_add_listing_unit_type',
  },
  {
    up: migration_20260714_000000_add_leads.up,
    down: migration_20260714_000000_add_leads.down,
    name: '20260714_000000_add_leads',
  },
  {
    up: migration_20260715_000000_add_blog_featured_cards.up,
    down: migration_20260715_000000_add_blog_featured_cards.down,
    name: '20260715_000000_add_blog_featured_cards',
  },
  {
    up: migration_20260716_000000_leads_crm_fields.up,
    down: migration_20260716_000000_leads_crm_fields.down,
    name: '20260716_000000_leads_crm_fields',
  },
  {
    up: migration_20260716_000001_link_opens.up,
    down: migration_20260716_000001_link_opens.down,
    name: '20260716_000001_link_opens',
  },
  {
    up: migration_20260717_000000_send_file.up,
    down: migration_20260717_000000_send_file.down,
    name: '20260717_000000_send_file',
  },
  {
    up: migration_20260807_000000_brochure_dwell.up,
    down: migration_20260807_000000_brochure_dwell.down,
    name: '20260807_000000_brochure_dwell',
  },
  {
    up: migration_20260817_000000_is_duplex.up,
    down: migration_20260817_000000_is_duplex.down,
    name: '20260817_000000_is_duplex',
  },
  {
    up: migration_20260818_000000_lead_status_site_visit_closed_won.up,
    down: migration_20260818_000000_lead_status_site_visit_closed_won.down,
    name: '20260818_000000_lead_status_site_visit_closed_won',
  },
  {
    up: migration_20260829_000000_builder_track_record.up,
    down: migration_20260829_000000_builder_track_record.down,
    name: '20260829_000000_builder_track_record',
  },
  {
    up: migration_20260903_000000_marketed_projects.up,
    down: migration_20260903_000000_marketed_projects.down,
    name: '20260903_000000_marketed_projects',
  },
  { up: paymentPlanFrequency.up, down: paymentPlanFrequency.down, name: '20260911_000000_payment_plan_frequency' },
  { up: leadFollowUp.up, down: leadFollowUp.down, name: '20260924_000000_lead_follow_up' },
  { up: marketedProjectAmenities.up, down: marketedProjectAmenities.down, name: '20260926_000000_marketed_project_amenities' },
  { up: marketedAvailableUnits.up, down: marketedAvailableUnits.down, name: '20260926_000001_marketed_available_units' },
  { up: crmPush.up, down: crmPush.down, name: '20260928_000000_crm_push' },
  { up: leadNotificationQueue.up, down: leadNotificationQueue.down, name: '20260928_000001_lead_notification_queue' },
  { up: finance.up, down: finance.down, name: '20261002_000000_finance' },
  { up: simpleFinance.up, down: simpleFinance.down, name: '20261003_000000_simple_finance' },
  { up: projectMarketing.up, down: projectMarketing.down, name: '20261008_000000_project_marketing' },
  { up: projectMarketingContent.up, down: projectMarketingContent.down, name: '20261008_000001_project_marketing_content' },
  { up: leadSchedules.up, down: leadSchedules.down, name: '20261012_000000_lead_schedules' },
  { up: crmFollowupsDevices.up, down: crmFollowupsDevices.down, name: '20261021_000000_crm_followups_devices' },
  { up: leadDeleteRules.up, down: leadDeleteRules.down, name: '20261021_000001_lead_delete_rules' },
  { up: simplifyLeadStatuses.up, down: simplifyLeadStatuses.down, name: '20261021_000002_simplify_lead_statuses' },
  { up: unitSoldOut.up, down: unitSoldOut.down, name: '20261024_000000_unit_sold_out' },
  { up: financeFunding.up, down: financeFunding.down, name: '20261027_000000_finance_funding' },
  { up: fourBedLounge.up, down: fourBedLounge.down, name: '20261108_000000_four_bed_lounge' },
  { up: financeProjects.up, down: financeProjects.down, name: '20261111_000000_finance_projects' },
  { up: financeIssueResolutions.up, down: financeIssueResolutions.down, name: '20261118_000000_finance_issue_resolutions' },
  { up: korangiCreek.up, down: korangiCreek.down, name: '20261119_000000_korangi_creek' },
  { up: siteVisitPending.up, down: siteVisitPending.down, name: '20261119_000001_site_visit_pending' },
  { up: metaLeadId.up, down: metaLeadId.down, name: '20261126_000000_meta_lead_id' },
  { up: leadStarred.up, down: leadStarred.down, name: '20261224_000000_lead_starred' },
];
