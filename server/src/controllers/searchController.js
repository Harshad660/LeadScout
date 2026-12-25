import SearchJob from '../models/SearchJob.js';
import SearchHistory from '../models/SearchHistory.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  jobEvents,
  markJobCancelled,
  requestCancelJob,
  runSearchJob
} from '../jobs/searchJobRunner.js';
import { getSupportedCategories } from '../services/providers/CategoryMapper.js';

const TERMINAL_STATUSES = new Set(['completed', 'partial', 'failed', 'cancelled']);

export const startSearch = asyncHandler(async (req, res) => {
  const { keyword, location, areaOrPincode, maxLeads, enableEnrichment, provider } =
    req.body;

  const job = await SearchJob.create({
    userId: req.user._id,
    keyword,
    location,
    areaOrPincode,
    maxLeads,
    enableEnrichment,
    provider,
    status: 'queued',
    currentStage: 1,
    stageLabel: 'Searching businesses',
    startedAt: new Date()
  });

  // Start background processing without blocking HTTP response
  setImmediate(() => {
    runSearchJob(job._id);
  });

  res.status(202).json({
    success: true,
    data: {
      job
    }
  });
});

export const getSearchStatus = asyncHandler(async (req, res) => {
  const { jobId } = req.params;
  const job = await SearchJob.findOne({ _id: jobId, userId: req.user._id });

  if (!job) {
    throw new AppError('Search job not found', 404, 'JOB_NOT_FOUND');
  }

  const wantsStream =
    req.query.stream === 'true' ||
    String(req.headers.accept || '').includes('text/event-stream');

  if (!wantsStream) {
    return res.json({
      success: true,
      data: { job }
    });
  }

  // Server-Sent Events stream for real-time job progress
  req.socket?.setKeepAlive?.(true);
  res.setTimeout?.(0);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let closed = false;
  let heartbeat;
  let onUpdate;
  const eventKey = `job:${job._id.toString()}`;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (heartbeat) clearInterval(heartbeat);
    if (onUpdate) jobEvents.off(eventKey, onUpdate);
  };

  const sendEvent = (eventName, payload) => {
    if (closed || res.writableEnded || res.destroyed) {
      cleanup();
      return;
    }
    try {
      res.write(`event: ${eventName}\n`);
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    } catch {
      cleanup();
    }
  };

  sendEvent('status', { job });

  if (TERMINAL_STATUSES.has(job.status)) {
    closed = true;
    return res.end();
  }

  onUpdate = (updatedJob) => {
    sendEvent('status', { job: updatedJob });
    if (TERMINAL_STATUSES.has(updatedJob.status)) {
      cleanup();
      if (!res.writableEnded && !res.destroyed) {
        res.end();
      }
    }
  };

  heartbeat = setInterval(() => {
    if (closed || res.writableEnded || res.destroyed) {
      cleanup();
      return;
    }
    try {
      res.write(': keepalive\n\n');
    } catch {
      cleanup();
    }
  }, 15000);

  jobEvents.on(eventKey, onUpdate);
  req.on('close', cleanup);
  res.on('error', cleanup);
});

export const cancelSearch = asyncHandler(async (req, res) => {
  const { jobId } = req.params;
  const job = await SearchJob.findOne({ _id: jobId, userId: req.user._id });

  if (!job) {
    throw new AppError('Search job not found', 404, 'JOB_NOT_FOUND');
  }

  if (TERMINAL_STATUSES.has(job.status)) {
    return res.json({
      success: true,
      data: { job }
    });
  }

  job.cancelRequested = true;
  const abortedActive = requestCancelJob(job._id);
  if (!abortedActive) {
    // Orphaned job (e.g., server restarted mid-search): mark cancelled immediately
    job.status = 'cancelled';
    job.stageLabel = 'Search cancelled';
    job.errorMessage = 'Search cancelled by user';
    job.completedAt = new Date();
  }
  await job.save();
  if (!abortedActive) {
    markJobCancelled(job);
  }

  res.json({
    success: true,
    data: { job }
  });
});

export const getSearchHistory = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    SearchHistory.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SearchHistory.countDocuments({ userId: req.user._id })
  ]);

  res.json({
    success: true,
    data: {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      }
    }
  });
});

export const listSupportedCategories = (_req, res) => {
  res.json({
    success: true,
    data: {
      categories: getSupportedCategories()
    }
  });
};

