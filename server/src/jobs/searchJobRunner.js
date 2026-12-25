import { EventEmitter } from 'events';
import SearchJob from '../models/SearchJob.js';
import SearchHistory from '../models/SearchHistory.js';
import providerRegistry from '../services/providers/ProviderRegistry.js';
import { enrichLeadsBatch } from '../services/enrichment/websiteEnricher.js';
import { cleanLeadRecord } from '../services/deduplication/normalizer.js';
import {
  deduplicateBatch,
  upsertLeadsForUser
} from '../services/deduplication/deduplicator.js';
import logger from '../config/logger.js';

export const jobEvents = new EventEmitter();
jobEvents.setMaxListeners(100);

const activeControllers = new Map();

function emitJobUpdate(jobDoc) {
  const payload = typeof jobDoc.toObject === 'function' ? jobDoc.toObject() : jobDoc;
  jobEvents.emit(`job:${payload._id.toString()}`, payload);
}

async function updateJobState(jobId, updates) {
  const updated = await SearchJob.findByIdAndUpdate(
    jobId,
    { $set: updates },
    { new: true }
  );
  if (updated) {
    emitJobUpdate(updated);
  }
  return updated;
}

async function isJobCancelled(jobId, controller) {
  if (controller?.signal?.aborted) return true;
  const job = await SearchJob.findById(jobId).select('cancelRequested status');
  if (!job || job.cancelRequested || job.status === 'cancelled') {
    controller?.abort();
    return true;
  }
  return false;
}

export function requestCancelJob(jobId) {
  const controller = activeControllers.get(String(jobId));
  if (controller) {
    controller.abort();
    return true;
  }
  return false;
}

export function markJobCancelled(jobDoc) {
  if (jobDoc) {
    emitJobUpdate(jobDoc);
  }
}

export async function runSearchJob(jobId) {
  const idStr = String(jobId);
  const controller = new AbortController();
  activeControllers.set(idStr, controller);
  const startedAtMs = Date.now();

  let job;
  try {
    job = await SearchJob.findById(jobId);
  } catch (err) {
    logger.error('Failed to load SearchJob', { jobId: idStr, message: err.message });
    activeControllers.delete(idStr);
    return;
  }

  if (!job) {
    activeControllers.delete(idStr);
    return;
  }

  const finalizeHistory = async (finalStatus, counts = {}) => {
    try {
      const durationMs = Date.now() - startedAtMs;
      await SearchHistory.create({
        userId: job.userId,
        searchJobId: job._id,
        keyword: job.keyword,
        location: job.location,
        areaOrPincode: job.areaOrPincode,
        provider: job.provider,
        resultsCount: counts.saved ?? 0,
        duplicatesSkipped: counts.duplicatesRemoved ?? 0,
        enrichedCount: counts.enriched ?? 0,
        durationMs,
        status: finalStatus
      });
    } catch (histErr) {
      logger.error('Failed to write SearchHistory', {
        jobId: idStr,
        message: histErr.message
      });
    }
  };

  try {
    const provider = providerRegistry.getProvider(job.provider);

    // Stage 1: Searching businesses (resolve location + query provider)
    job = await updateJobState(jobId, {
      status: 'searching',
      currentStage: 1,
      stageLabel: 'Searching businesses'
    });

    const geocodedLocation = await provider.geocodeLocation(
      job.location,
      job.areaOrPincode,
      controller.signal
    );

    if (await isJobCancelled(jobId, controller)) {
      throw Object.assign(new Error('Search cancelled by user'), { code: 'SEARCH_CANCELLED' });
    }

    job = await updateJobState(jobId, {
      geocodedLocation
    });

    // Stage 2: Collecting available records
    job = await updateJobState(jobId, {
      status: 'collecting',
      currentStage: 2,
      stageLabel: 'Collecting available records'
    });

    const searchResult = await provider.searchBusinesses({
      keyword: job.keyword,
      geocodedLocation,
      maxLeads: job.maxLeads,
      signal: controller.signal
    });

    const rawLeads = searchResult.leads || [];
    await updateJobState(jobId, {
      resolvedCategories: [searchResult.resolvedCategory],
      'progress.totalFound': rawLeads.length,
      'metrics.elapsedMs': Date.now() - startedAtMs
    });

    if (await isJobCancelled(jobId, controller)) {
      throw Object.assign(new Error('Search cancelled by user'), { code: 'SEARCH_CANCELLED' });
    }

    // Stage 3: Extracting website contacts
    let enrichedCount = 0;
    let enrichmentFailedCount = 0;

    if (job.enableEnrichment && rawLeads.length > 0) {
      await updateJobState(jobId, {
        status: 'enriching',
        currentStage: 3,
        stageLabel: 'Extracting website contacts'
      });

      let lastProgressFlush = 0;
      const enrichSummary = await enrichLeadsBatch(rawLeads, {
        signal: controller.signal,
        onProgress: async ({ completed, enriched, failed }) => {
          const now = Date.now();
          if (now - lastProgressFlush > 600 || completed === rawLeads.length) {
            lastProgressFlush = now;
            await updateJobState(jobId, {
              'progress.processed': completed,
              'progress.enriched': enriched,
              'progress.enrichmentFailed': failed,
              'metrics.elapsedMs': now - startedAtMs
            });
          }
        }
      });
      enrichedCount = enrichSummary.enriched;
      enrichmentFailedCount = enrichSummary.failed;
    } else {
      await updateJobState(jobId, {
        status: 'enriching',
        currentStage: 3,
        stageLabel: 'Extracting website contacts',
        'progress.processed': rawLeads.length
      });
    }

    if (await isJobCancelled(jobId, controller)) {
      throw Object.assign(new Error('Search cancelled by user'), { code: 'SEARCH_CANCELLED' });
    }

    // Stage 4: Cleaning data
    await updateJobState(jobId, {
      status: 'cleaning',
      currentStage: 4,
      stageLabel: 'Cleaning data',
      'metrics.elapsedMs': Date.now() - startedAtMs
    });

    const cleanedLeads = rawLeads.map(cleanLeadRecord);

    // Stage 5: Removing duplicates
    await updateJobState(jobId, {
      status: 'deduplicating',
      currentStage: 5,
      stageLabel: 'Removing duplicates',
      'metrics.elapsedMs': Date.now() - startedAtMs
    });

    const { uniqueLeads, duplicatesRemoved: batchDupes } = deduplicateBatch(cleanedLeads);

    if (await isJobCancelled(jobId, controller)) {
      throw Object.assign(new Error('Search cancelled by user'), { code: 'SEARCH_CANCELLED' });
    }

    // Stage 6: Saving results
    await updateJobState(jobId, {
      status: 'saving',
      currentStage: 6,
      stageLabel: 'Saving results',
      'metrics.elapsedMs': Date.now() - startedAtMs
    });

    const upsertSummary = await upsertLeadsForUser(job.userId, job._id, uniqueLeads);
    const totalDupes = batchDupes + upsertSummary.duplicatesSkipped;

    // Measure actual completeness against problem statement targets
    const docs = upsertSummary.savedLeadDocs;
    const denom = Math.max(docs.length, 1);
    const coreCompleteCount = docs.filter(
      (d) => Boolean(d.businessName && d.fullAddress && d.phone)
    ).length;
    const contactCompleteCount = docs.filter(
      (d) => Boolean(d.primaryEmail || d.website)
    ).length;

    const finalStatus =
      upsertSummary.failed > 0 && upsertSummary.saved + upsertSummary.updated > 0
        ? 'partial'
        : 'completed';
    const elapsedMs = Date.now() - startedAtMs;

    await updateJobState(jobId, {
      status: finalStatus,
      currentStage: 7,
      stageLabel: 'Search completed',
      'progress.totalFound': rawLeads.length,
      'progress.processed': rawLeads.length,
      'progress.enriched': enrichedCount,
      'progress.enrichmentFailed': enrichmentFailedCount,
      'progress.duplicatesRemoved': totalDupes,
      'progress.saved': upsertSummary.saved,
      'progress.updated': upsertSummary.updated,
      'progress.failed': upsertSummary.failed,
      'metrics.coreCompleteCount': coreCompleteCount,
      'metrics.contactCompleteCount': contactCompleteCount,
      'metrics.coreCompletePct': docs.length
        ? Math.round((coreCompleteCount / denom) * 100)
        : 0,
      'metrics.contactCompletePct': docs.length
        ? Math.round((contactCompleteCount / denom) * 100)
        : 0,
      'metrics.elapsedMs': elapsedMs,
      completedAt: new Date()
    });

    await finalizeHistory(finalStatus, {
      saved: upsertSummary.saved + upsertSummary.updated,
      duplicatesRemoved: totalDupes,
      enriched: enrichedCount
    });
  } catch (err) {
    const elapsedMs = Date.now() - startedAtMs;
    const cancelled =
      err?.code === 'SEARCH_CANCELLED' ||
      err?.name === 'CanceledError' ||
      controller.signal.aborted;

    const finalStatus = cancelled ? 'cancelled' : 'failed';
    const message = cancelled
      ? 'Search cancelled by user'
      : err?.message || 'Search job failed';

    logger.warn('Search job ended early', { jobId: idStr, finalStatus, message });

    try {
      await updateJobState(jobId, {
        status: finalStatus,
        stageLabel: cancelled ? 'Search cancelled' : 'Search failed',
        errorMessage: message,
        'metrics.elapsedMs': elapsedMs,
        completedAt: new Date()
      });
    } catch (stateErr) {
      logger.error('Failed to persist failed SearchJob state', {
        jobId: idStr,
        message: stateErr.message
      });
    }

    await finalizeHistory(finalStatus, {
      saved: 0,
      duplicatesRemoved: 0,
      enriched: 0
    });
  } finally {
    activeControllers.delete(idStr);
  }
}

