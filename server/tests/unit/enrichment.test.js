import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPrivateOrReservedIp,
  normalizeWebsiteUrl,
  validateSafePublicUrl
} from '../../src/services/enrichment/urlValidator.js';
import { extractContactsFromHtml } from '../../src/services/enrichment/contactExtractor.js';
import { isPathAllowed, parseRobotsTxt } from '../../src/services/enrichment/robotsChecker.js';
import { enrichWebsite, safeHttpGet } from '../../src/services/enrichment/websiteEnricher.js';

test('rejects dangerous schemes and private/reserved IPs (SSRF protection)', async () => {
  assert.equal(normalizeWebsiteUrl('javascript:alert(1)'), null);
  assert.equal(normalizeWebsiteUrl('file:///etc/passwd'), null);
  assert.equal(normalizeWebsiteUrl('ftp://example.com'), null);
  assert.equal(normalizeWebsiteUrl('acme.com'), 'https://acme.com/');

  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('172.16.0.1'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.1'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('93.184.216.34'), false);

  const localhostRes = await validateSafePublicUrl('http://localhost:5000');
  assert.equal(localhostRes.valid, false);

  const credsRes = await validateSafePublicUrl('https://user:pass@example.com');
  assert.equal(credsRes.valid, false);

  const dnsPrivateRes = await validateSafePublicUrl('https://internal-rebind.example', async () => [
    { address: '10.10.0.4', family: 4 }
  ]);
  assert.equal(dnsPrivateRes.valid, false);

  const dnsPublicRes = await validateSafePublicUrl('https://acme.example', async () => [
    { address: '93.184.216.34', family: 4 }
  ]);
  assert.equal(dnsPublicRes.valid, true);
});

test('blocks redirects pointing to internal/private addresses', async () => {
  const mockDns = async (hostname) => {
    if (hostname === 'public.example') return [{ address: '93.184.216.34', family: 4 }];
    return [{ address: '127.0.0.1', family: 4 }];
  };

  const mockHttp = {
    async get() {
      return {
        status: 302,
        headers: { location: 'http://127.0.0.1/admin' },
        data: ''
      };
    }
  };

  await assert.rejects(
    () =>
      safeHttpGet('https://public.example', {
        dnsResolver: mockDns,
        httpClient: mockHttp
      }),
    /private or reserved/i
  );
});

test('extracts mailto, visible text emails, tel links, social URLs, and Contact links', () => {
  const html = `
    <html>
      <body>
        <a href="mailto:Hello@AcmeDental.in?subject=Inquiry">Email Us</a>
        <a href="tel:+91 20 2555 1234">Call Clinic</a>
        <p>Support desk: support@acmedental.in or ignore image@2x.png and test@example.com</p>
        <a href="https://www.linkedin.com/company/acme-dental">LinkedIn</a>
        <a href="https://www.instagram.com/acmedental/">Instagram</a>
        <a href="https://www.facebook.com/sharer/sharer.php?u=x">Share</a>
        <a href="/contact-us">Contact Us</a>
        <a href="/wp-login.php">Login</a>
      </body>
    </html>
  `;

  const result = extractContactsFromHtml(html, 'https://acmedental.in/');
  assert.deepEqual(
    result.emails.map((e) => e.address),
    ['hello@acmedental.in', 'support@acmedental.in']
  );
  assert.deepEqual(result.phones, ['+91 20 2555 1234']);
  assert.equal(result.socialLinks.linkedin, 'https://www.linkedin.com/company/acme-dental');
  assert.equal(result.socialLinks.instagram, 'https://www.instagram.com/acmedental/');
  assert.equal(result.socialLinks.facebook, null);
  assert.deepEqual(result.relevantLinks, ['https://acmedental.in/contact-us']);
});

test('respects robots.txt disallow directives', () => {
  const rules = parseRobotsTxt('User-agent: *\nDisallow: /private\nDisallow: /admin');
  assert.equal(isPathAllowed('/contact', rules), true);
  assert.equal(isPathAllowed('/private/staff', rules), false);

  const disallowAll = parseRobotsTxt('User-agent: *\nDisallow: /');
  assert.equal(isPathAllowed('/contact', disallowAll), false);
});

test('enriches multi-page public site with mocked HTTP responses', async () => {
  const mockDns = async () => [{ address: '93.184.216.34', family: 4 }];
  const mockHttp = {
    async get(url) {
      if (url.endsWith('/robots.txt')) {
        return { status: 200, headers: { 'content-type': 'text/plain' }, data: 'User-agent: *\nAllow: /' };
      }
      if (url === 'https://acme-dental.in/') {
        return {
          status: 200,
          headers: { 'content-type': 'text/html' },
          data: '<html><body><a href="/contact">Contact Us</a><a href="https://linkedin.com/company/acme">LI</a></body></html>'
        };
      }
      if (url === 'https://acme-dental.in/contact') {
        return {
          status: 200,
          headers: { 'content-type': 'text/html' },
          data: '<html><body><a href="mailto:care@acme-dental.in">care@acme-dental.in</a><a href="tel:+919822001122">Call</a></body></html>'
        };
      }
      throw new Error('Unexpected URL ' + url);
    }
  };

  const result = await enrichWebsite('https://acme-dental.in', {
    dnsResolver: mockDns,
    httpClient: mockHttp
  });

  assert.equal(result.status, 'completed');
  assert.equal(result.emails.length, 1);
  assert.equal(result.emails[0].address, 'care@acme-dental.in');
  assert.equal(result.emails[0].sourceUrl, 'https://acme-dental.in/contact');
  assert.equal(result.phones[0], '+919822001122');
  assert.equal(result.socialLinks.linkedin, 'https://linkedin.com/company/acme');
});

