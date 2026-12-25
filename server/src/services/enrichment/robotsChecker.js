const ROBOTS_CACHE = new Map();
const CACHE_TTL_MS = 15 * 60 * 1000;

export function parseRobotsTxt(content) {
  if (!content || typeof content !== 'string') {
    return { disallowAll: false, disallowedPaths: [] };
  }

  const lines = content.split(/\r?\n/);
  let appliesToAll = false;
  const disallowedPaths = [];

  for (const rawLine of lines) {
    const line = rawLine.split('#')[0].trim();
    if (!line) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const directive = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (directive === 'user-agent') {
      appliesToAll = value === '*';
    } else if (appliesToAll && directive === 'disallow' && value) {
      disallowedPaths.push(value);
    }
  }

  const disallowAll = disallowedPaths.includes('/');
  return { disallowAll, disallowedPaths };
}

export function isPathAllowed(pathname, rules) {
  if (!rules) return true;
  if (rules.disallowAll) return false;
  return !rules.disallowedPaths.some(
    (prefix) => prefix && pathname.startsWith(prefix)
  );
}

export async function checkRobotsPolicy(targetUrl, safeFetch) {
  const parsed = new URL(targetUrl);
  const origin = parsed.origin;
  const cached = ROBOTS_CACHE.get(origin);

  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return isPathAllowed(parsed.pathname, cached.rules);
  }

  let rules = { disallowAll: false, disallowedPaths: [] };
  try {
    const response = await safeFetch(`${origin}/robots.txt`, {
      timeoutMs: 4000,
      maxBytes: 100 * 1024
    });
    if (response && response.status >= 200 && response.status < 300 && typeof response.data === 'string') {
      rules = parseRobotsTxt(response.data);
    }
  } catch {
    // If robots.txt is missing/unreachable, default to allowing public homepage/contact check
  }

  ROBOTS_CACHE.set(origin, { rules, fetchedAt: Date.now() });
  return isPathAllowed(parsed.pathname, rules);
}

export function clearRobotsCache() {
  ROBOTS_CACHE.clear();
}

