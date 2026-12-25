import axios from 'axios';
import pLimit from 'p-limit';
import env from '../../config/env.js';
import { validateSafePublicUrl } from './urlValidator.js';
import { checkRobotsPolicy } from './robotsChecker.js';
import { extractContactsFromHtml } from './contactExtractor.js';
import { renderWithPlaywrightIfEnabled } from './jsRenderer.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MAX_REDIRECTS = 3;
const RETRY_DELAYS_MS = [500, 1200];

export async function safeHttpGet(rawUrl, options = {}) {
  const {
    timeoutMs = env.enrichmentTimeoutMs,
    maxBytes = env.enrichmentMaxBytes,
    dnsResolver,
    httpClient = axios,
    signal
  } = options;

  let currentUrl = rawUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (signal?.aborted) {
      throw new Error('Cancelled');
    }

    const check = await validateSafePublicUrl(currentUrl, dnsResolver);
    if (!check.valid) {
      const err = new Error(check.reason || 'Unsafe URL blocked');
      err.code = 'UNSAFE_URL';
      throw err;
    }

    let response;
    let lastErr;
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      try {
        response = await httpClient.get(check.url, {
          timeout: timeoutMs,
          maxContentLength: maxBytes,
          maxBodyLength: maxBytes,
          maxRedirects: 0,
          responseType: 'text',
          validateStatus: (status) => status >= 200 && status < 400,
          headers: {
            'User-Agent': env.osmUserAgent,
            Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8'
          },
          signal
        });
        break;
      } catch (err) {
        lastErr = err;
        const status = err.response?.status;
        // Handle 3xx redirects when axios treats them as responses
        if (status >= 300 && status < 400 && err.response?.headers?.location) {
          response = err.response;
          break;
        }
        const retryable =
          !status || status === 429 || status === 502 || status === 503 || status === 504;
        if (!retryable || attempt === RETRY_DELAYS_MS.length || signal?.aborted) {
          throw err;
        }
        await sleep(RETRY_DELAYS_MS[attempt]);
      }
    }

    if (!response) {
      throw lastErr || new Error('Failed to fetch URL');
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers?.location;
      if (!location) {
        throw new Error('Redirect without Location header');
      }
      try {
        currentUrl = new URL(location, check.url).toString();
      } catch {
        throw new Error('Invalid redirect Location header');
      }
      continue;
    }

    const contentType = String(response.headers?.['content-type'] || '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml') &&
      !contentType.includes('text/plain')
    ) {
      throw new Error(`Unsupported content type: ${contentType}`);
    }

    return {
      status: response.status,
      finalUrl: check.url,
      data: typeof response.data === 'string' ? response.data : ''
    };
  }

  throw new Error('Too many redirects');
}

export async function enrichWebsite(rawUrl, options = {}) {
  const {
    maxPages = env.enrichmentMaxPages,
    dnsResolver,
    httpClient = axios,
    signal,
    skipRobots = false
  } = options;

  const initialValidation = await validateSafePublicUrl(rawUrl, dnsResolver);
  if (!initialValidation.valid) {
    return {
      status: 'failed',
      reason: initialValidation.reason,
      emails: [],
      phones: [],
      phoneSourceUrl: null,
      socialLinks: { facebook: null, instagram: null, linkedin: null, twitter: null, sourceUrl: null },
      pagesVisited: []
    };
  }

  const safeFetch = (url, fetchOpts = {}) =>
    safeHttpGet(url, { dnsResolver, httpClient, signal, ...fetchOpts });

  if (!skipRobots) {
    const allowed = await checkRobotsPolicy(initialValidation.url, safeFetch);
    if (!allowed) {
      return {
        status: 'skipped',
        reason: 'Blocked by website robots.txt policy',
        emails: [],
        phones: [],
        phoneSourceUrl: null,
        socialLinks: { facebook: null, instagram: null, linkedin: null, twitter: null, sourceUrl: null },
        pagesVisited: []
      };
    }
  }

  const emailsMap = new Map();
  const phonesList = [];
  let phoneSourceUrl = null;
  const socialLinks = {
    facebook: null,
    instagram: null,
    linkedin: null,
    twitter: null,
    sourceUrl: null
  };
  const pagesVisited = [];
  const queue = [initialValidation.url];
  const visitedSet = new Set();

  while (queue.length > 0 && pagesVisited.length < maxPages) {
    if (signal?.aborted) break;
    const pageUrl = queue.shift();
    if (visitedSet.has(pageUrl)) continue;
    visitedSet.add(pageUrl);

    if (!skipRobots && pagesVisited.length > 0) {
      const allowed = await checkRobotsPolicy(pageUrl, safeFetch);
      if (!allowed) continue;
    }

    try {
      const res = await safeFetch(pageUrl);
      pagesVisited.push(res.finalUrl);

      let extracted = extractContactsFromHtml(res.data, res.finalUrl);

      // Optional JS-rendered fallback only if SPA shell detected and nothing found
      if (
        extracted.looksLikeSpaShell &&
        extracted.emails.length === 0 &&
        extracted.phones.length === 0
      ) {
        const renderedHtml = await renderWithPlaywrightIfEnabled(res.finalUrl);
        if (renderedHtml) {
          extracted = extractContactsFromHtml(renderedHtml, res.finalUrl);
        }
      }

      for (const emailObj of extracted.emails) {
        if (!emailsMap.has(emailObj.address)) {
          emailsMap.set(emailObj.address, {
            ...emailObj,
            extractedAt: new Date()
          });
        }
      }

      if (extracted.phones.length > 0 && !phoneSourceUrl) {
        phoneSourceUrl = res.finalUrl;
      }
      for (const ph of extracted.phones) {
        if (!phonesList.includes(ph)) {
          phonesList.push(ph);
        }
      }

      for (const platform of ['facebook', 'instagram', 'linkedin', 'twitter']) {
        if (!socialLinks[platform] && extracted.socialLinks[platform]) {
          socialLinks[platform] = extracted.socialLinks[platform];
          if (!socialLinks.sourceUrl) {
            socialLinks.sourceUrl = res.finalUrl;
          }
        }
      }

      // Queue relevant Contact / About links from homepage
      if (pagesVisited.length === 1) {
        for (const nextLink of extracted.relevantLinks) {
          if (!visitedSet.has(nextLink) && queue.length < maxPages * 2) {
            queue.push(nextLink);
          }
        }
      }
    } catch (err) {
      if (pagesVisited.length === 0) {
        return {
          status: 'failed',
          reason: err.message,
          emails: [],
          phones: [],
          phoneSourceUrl: null,
          socialLinks,
          pagesVisited
        };
      }
    }
  }

  const hasAny =
    emailsMap.size > 0 ||
    phonesList.length > 0 ||
    Boolean(
      socialLinks.facebook ||
        socialLinks.instagram ||
        socialLinks.linkedin ||
        socialLinks.twitter
    );

  return {
    status: hasAny ? 'completed' : 'partial',
    reason: hasAny ? null : 'No public contact details found on visited pages',
    emails: Array.from(emailsMap.values()),
    phones: phonesList,
    phoneSourceUrl,
    socialLinks,
    pagesVisited
  };
}

export async function enrichLeadsBatch(leads, options = {}) {
  const {
    concurrency = env.enrichmentConcurrency,
    signal,
    onProgress
  } = options;
  const limit = pLimit(concurrency);

  let completed = 0;
  let enriched = 0;
  let failed = 0;

  const tasks = leads.map((lead) =>
    limit(async () => {
      if (signal?.aborted) {
        return lead;
      }

      try {
        if (!lead.website) {
          completed += 1;
          lead.enrichmentStatus = 'not_applicable';
          lead.enrichmentNotes = 'No website available for enrichment';
          if (onProgress) await onProgress({ completed, enriched, failed });
          return lead;
        }

        const result = await enrichWebsite(lead.website, { signal });
        completed += 1;

        if (result.status === 'completed' || result.status === 'partial') {
          if (result.status === 'completed') enriched += 1;

          // Merge extracted emails with any OSM-provided emails
          const existingEmails = new Map(
            (lead.emails || [])
              .filter((e) => e && e.address)
              .map((e) => [String(e.address).toLowerCase(), e])
          );
          for (const e of result.emails) {
            if (!existingEmails.has(e.address)) {
              existingEmails.set(e.address, e);
            }
          }
          lead.emails = Array.from(existingEmails.values());
          if (!lead.primaryEmail && lead.emails.length > 0) {
            lead.primaryEmail = lead.emails[0].address;
          }

          if (!lead.phone && result.phones.length > 0) {
            lead.phone = result.phones[0];
            lead.phoneSourceUrl = result.phoneSourceUrl;
          }

          lead.socialLinks = {
            facebook: lead.socialLinks?.facebook || result.socialLinks.facebook,
            instagram: lead.socialLinks?.instagram || result.socialLinks.instagram,
            linkedin: lead.socialLinks?.linkedin || result.socialLinks.linkedin,
            twitter: lead.socialLinks?.twitter || result.socialLinks.twitter,
            sourceUrl: lead.socialLinks?.sourceUrl || result.socialLinks.sourceUrl
          };

          lead.enrichmentStatus = result.status;
          lead.enrichmentNotes =
            result.pagesVisited.length > 0
              ? `Checked ${result.pagesVisited.length} public page(s)`
              : result.reason;
        } else if (result.status === 'skipped') {
          lead.enrichmentStatus = 'skipped';
          lead.enrichmentNotes = result.reason;
        } else {
          failed += 1;
          lead.enrichmentStatus = 'failed';
          lead.enrichmentNotes = result.reason;
        }

        if (onProgress) await onProgress({ completed, enriched, failed });
      } catch (err) {
        completed += 1;
        failed += 1;
        lead.enrichmentStatus = 'failed';
        lead.enrichmentNotes = err?.message || 'Unexpected enrichment error';
        if (onProgress) {
          await onProgress({ completed, enriched, failed }).catch(() => {});
        }
      }
      return lead;
    })
  );

  await Promise.all(tasks);
  return { enriched, failed };
}

