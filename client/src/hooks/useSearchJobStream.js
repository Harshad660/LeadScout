import { useEffect, useRef, useState } from 'react';
import { searchService } from '../services/searchService';

const TERMINAL_STATUSES = new Set(['completed', 'partial', 'failed', 'cancelled']);
const MAX_CONSECUTIVE_POLL_ERRORS = 8;

export function useSearchJobStream(jobId, initialJob = null) {
  const [job, setJob] = useState(initialJob);
  const [error, setError] = useState(null);
  const pollTimerRef = useRef(null);

  useEffect(() => {
    if (initialJob) {
      setJob(initialJob);
      setError(null);
    }
  }, [initialJob]);

  useEffect(() => {
    if (!jobId) return undefined;

    let cancelled = false;
    let eventSource = null;
    let consecutiveErrors = 0;

    const startPollingFallback = () => {
      if (pollTimerRef.current || cancelled) return;
      const poll = async () => {
        if (cancelled) return;
        try {
          const latest = await searchService.getJobStatus(jobId);
          consecutiveErrors = 0;
          if (!cancelled) {
            setError(null);
            setJob(latest);
            if (TERMINAL_STATUSES.has(latest.status)) {
              clearInterval(pollTimerRef.current);
              pollTimerRef.current = null;
            }
          }
        } catch (err) {
          consecutiveErrors += 1;
          if (!cancelled && consecutiveErrors >= MAX_CONSECUTIVE_POLL_ERRORS) {
            clearInterval(pollTimerRef.current);
            pollTimerRef.current = null;
            setError(
              err?.response?.data?.error?.message ||
                'Lost connection to the LeadScout backend server (port 5000). Ensure the API server and MongoDB are running.'
            );
          }
        }
      };
      poll();
      pollTimerRef.current = setInterval(poll, 2000);
    };

    const apiBase = import.meta.env.VITE_API_URL || '/api';
    const streamUrl = `${apiBase}/search/${jobId}/status?stream=true`;

    if (typeof EventSource !== 'undefined') {
      eventSource = new EventSource(streamUrl, { withCredentials: true });
      eventSource.addEventListener('status', (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (!cancelled && parsed.job) {
            setError(null);
            setJob(parsed.job);
            if (TERMINAL_STATUSES.has(parsed.job.status)) {
              eventSource.close();
            }
          }
        } catch {
          // Ignore malformed event chunk
        }
      });

      eventSource.onerror = () => {
        eventSource.close();
        startPollingFallback();
      };
    } else {
      startPollingFallback();
    }

    return () => {
      cancelled = true;
      if (eventSource) eventSource.close();
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [jobId]);

  return { job, setJob, error };
}
