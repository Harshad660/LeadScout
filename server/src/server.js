import mongoose from 'mongoose';
import app from './app.js';
import env from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import logger from './config/logger.js';
import {
  startScheduledRefreshJob,
  stopScheduledRefreshJob
} from './jobs/scheduledRefresh.js';

let server;

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection', {
    message: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined
  });
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception', {
    message: err?.message || String(err),
    stack: err?.stack
  });
});

mongoose.connection.on('error', (err) => {
  logger.error('MongoDB connection error', { message: err.message });
});

async function startServer() {
  await connectDatabase();

  server = app.listen(env.port, () => {
    logger.info(`LeadScout API listening on port ${env.port}`, {
      env: env.nodeEnv
    });
  });

  // Disable requestTimeout so long-lived SSE streams (/api/search/:jobId/status?stream=true) stay open
  server.requestTimeout = 0;
  server.keepAliveTimeout = 65000;

  startScheduledRefreshJob();
}

async function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down gracefully`);
  stopScheduledRefreshJob();

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer().catch((err) => {
  logger.error('Failed to start LeadScout server', { message: err.message });
  process.exit(1);
});
