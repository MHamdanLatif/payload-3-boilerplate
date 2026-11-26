export async function register() {
  if (
    process.env.NEXT_RUNTIME === 'nodejs' &&
    process.env.NEXT_PHASE !== 'phase-production-build'
  ) {
    const { startFollowUpReminders } = await import('./lib/follow-up-reminders')
    const { startMetaLeadSync } = await import('./lib/meta-leadgen')
    const getPayloadInstance = async () => {
      const { getPayload } = await import('payload')
      const { default: config } = await import('./payload.config')
      return getPayload({ config })
    }
    startFollowUpReminders(getPayloadInstance)
    // Backup for missed Instant Form webhooks; idle unless the Meta env is set.
    startMetaLeadSync(getPayloadInstance)
  }
}
