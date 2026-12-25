import dns from 'node:dns/promises';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal'
]);

const BLOCKED_SUFFIXES = ['.local', '.internal', '.localhost', '.localdomain', '.home', '.lan'];

function ipv4ToInt(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inCidr4(ipInt, baseIp, prefixBits) {
  const baseInt = ipv4ToInt(baseIp);
  if (ipInt === null || baseInt === null) return false;
  const mask = prefixBits === 0 ? 0 : (~0 << (32 - prefixBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrReservedIp(ip) {
  if (!ip || typeof ip !== 'string') return true;
  const clean = ip.trim().toLowerCase();

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (clean.startsWith('::ffff:')) {
    const mappedV4 = clean.slice(7);
    if (net.isIPv4(mappedV4)) {
      return isPrivateOrReservedIp(mappedV4);
    }
  }

  if (net.isIPv4(clean)) {
    const ipInt = ipv4ToInt(clean);
    if (ipInt === null) return true;
    return (
      inCidr4(ipInt, '0.0.0.0', 8) || // "This" network
      inCidr4(ipInt, '10.0.0.0', 8) || // Private RFC1918
      inCidr4(ipInt, '100.64.0.0', 10) || // CGNAT RFC6598
      inCidr4(ipInt, '127.0.0.0', 8) || // Loopback
      inCidr4(ipInt, '169.254.0.0', 16) || // Link-local / cloud metadata
      inCidr4(ipInt, '172.16.0.0', 12) || // Private RFC1918
      inCidr4(ipInt, '192.0.0.0', 24) || // IETF protocol assignments
      inCidr4(ipInt, '192.0.2.0', 24) || // TEST-NET-1
      inCidr4(ipInt, '192.168.0.0', 16) || // Private RFC1918
      inCidr4(ipInt, '198.18.0.0', 15) || // Benchmarking
      inCidr4(ipInt, '198.51.100.0', 24) || // TEST-NET-2
      inCidr4(ipInt, '203.0.113.0', 24) || // TEST-NET-3
      inCidr4(ipInt, '224.0.0.0', 4) || // Multicast
      inCidr4(ipInt, '240.0.0.0', 4) // Reserved / Broadcast
    );
  }

  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    // Unique local addresses fc00::/7 (fc.. or fd..)
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
    // Link-local fe80::/10 (fe80..febf)
    if (/^fe[89ab][0-9a-f]:/i.test(clean)) return true;
    // Multicast ff00::/8
    if (clean.startsWith('ff')) return true;
    return false;
  }

  return true;
}

export function normalizeWebsiteUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Reject dangerous schemes explicitly
  if (/^(javascript|data|vbscript|file|ftp):/i.test(trimmed)) {
    return null;
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractDomain(rawUrl) {
  const normalized = normalizeWebsiteUrl(rawUrl);
  if (!normalized) return null;
  try {
    const parsed = new URL(normalized);
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

export async function validateSafePublicUrl(rawUrl, dnsResolver = dns.lookup) {
  const normalized = normalizeWebsiteUrl(rawUrl);
  if (!normalized) {
    return { valid: false, reason: 'Invalid or unsupported URL scheme' };
  }

  let parsed;
  try {
    parsed = new URL(normalized);
  } catch {
    return { valid: false, reason: 'Malformed URL' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'URLs containing credentials are not allowed' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    BLOCKED_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return { valid: false, reason: 'Private or internal hostnames are blocked' };
  }

  // If hostname is a literal IP address
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      return { valid: false, reason: 'Private or reserved IP addresses are blocked' };
    }
    return { valid: true, url: parsed.toString(), hostname, resolvedIp: hostname };
  }

  try {
    const records = await dnsResolver(hostname, { all: true });
    if (!Array.isArray(records) || records.length === 0) {
      return { valid: false, reason: 'Hostname could not be resolved' };
    }
    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        return {
          valid: false,
          reason: `Resolved IP (${record.address}) is private or reserved`
        };
      }
    }
    return {
      valid: true,
      url: parsed.toString(),
      hostname,
      resolvedIp: records[0].address
    };
  } catch {
    return { valid: false, reason: 'DNS resolution failed for hostname' };
  }
}

