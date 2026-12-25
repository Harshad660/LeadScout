import cron from 'node-cron';
import env from '../config/env.js';
import logger from '../config/logger.js';
import User from '../models/User.js';
import Lead from '../models/Lead.js';
import { enrichWebsite } from '../services/enrichment/websiteEnricher.js';
import { cleanLeadRecord } from '../services/deduplication/normalizer.js';

let scheduledTask = null;

export async function refreshStaleLeadsBatch(limitPerRun = 20) {
  const cutoff = new Date(Date.now() - env.refreshStaleDays * 24 * 60 * 60 * 1000);
  const optedInUsers = await User.find({
    'preferences.scheduledRefreshEnabled': true
  }).select('_id');

  if (optedInUsers.length === 0) {
    return { refreshed: 0 };
  }

  const userIds = optedInUsers.map((u) => u._id);
  const staleLeads = await Lead.find({
    userId: { $in: userIds },
    website: { $ne: null },
    $or: [{ lastRefreshedAt: { $lt: cutoff } }, { lastRefreshedAt: null }]
  })
    .sort({ lastRefreshedAt: 1 })
    .limit(limitPerRun);

  let refreshed = 0;
  for (const lead of staleLeads) {
    try {
      const result = await enrichWebsite(lead.website);
      if (result.status === 'completed' || result.status === 'partial') {
        const mergedEmails = new Map(
          (lead.emails || []).map((e) => [e.address.toLowerCase(), e])
        );
        for (const e of result.emails) {
          if (!mergedEmails.has(e.address)) {
            mergedEmails.set(e.address, e);
          }
        }
        const cleaned = cleanLeadRecord({
          ...lead.toObject(),
          emails: Array.from(mergedEmails.values()),
          phone: lead.phone || result.phones[0] || null,
          socialLinks: {
            facebook: lead.socialLinks?.facebook || result.socialLinks.facebook,
            instagram: lead.socialLinks?.instagram || result.socialLinks.instagram,
            linkedin: lead.socialLinks?.linkedin || result.socialLinks.linkedin,
            twitter: lead.socialLinks?.twitter || result.socialLinks.twitter,
            sourceUrl: lead.socialLinks?.sourceUrl || result.socialLinks.sourceUrl
          }
        });

        await Lead.updateOne(
          { _id: lead._id },
          {
            $set: {
              emails: cleaned.emails,
              primaryEmail: cleaned.primaryEmail,
              phone: cleaned.phone,
              normalizedPhone: cleaned.normalizedPhone,
              socialLinks: cleaned.socialLinks,
              completenessScore: cleaned.completenessScore,
              enrichmentStatus: result.status,
              lastRefreshedAt: new Date()
            }
          }
        );
        refreshed += 1;
      } else {
        await Lead.updateOne(
          { _id: lead._id },
          { $set: { lastRefreshedAt: new Date() } }
        );
      }
    } catch (err) {
      logger.warn('Scheduled refresh failed for lead', {
        leadId: lead._id.toString(),
        message: err.message
      });
    }
  }

  return { refreshed };
}

export function startScheduledRefreshJob() {
  if (!env.enableScheduledRefresh) {
    return null;
  }
  if (!cron.validate(env.refreshCronSchedule)) {
    logger.warn('Invalid REFRESH_CRON_SCHEDULE, skipping cron setup', {
      schedule: env.refreshCronSchedule
    });
    return null;
  }

  scheduledTask = cron.schedule(env.refreshCronSchedule, async () => {
    logger.info('Running scheduled stale lead refresh');
    const summary = await refreshStaleLeadsBatch();
    logger.info('Scheduled stale lead refresh completed', summary);
  });

  return scheduledTask;
}

export function stopScheduledRefreshJob() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

