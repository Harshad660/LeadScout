import * as cheerio from 'cheerio';

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}/g;

const IGNORED_EMAIL_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'domain.com',
  'email.com',
  'sentry.io',
  'wixpress.com',
  'squarespace.com',
  'googleapis.com',
  'w3.org',
  'schema.org'
]);

const IGNORED_EMAIL_EXTENSIONS = /\.(png|jpg|jpeg|gif|svg|webp|ico|css|js|woff|woff2|ttf|pdf)$/i;

const RELEVANT_PAGE_KEYWORDS = [
  'contact',
  'contact-us',
  'contactus',
  'about',
  'about-us',
  'aboutus',
  'reach-us',
  'get-in-touch',
  'connect',
  'support',
  'team'
];

const EXCLUDED_PAGE_KEYWORDS = [
  'login',
  'signin',
  'sign-in',
  'register',
  'signup',
  'wp-login',
  'wp-admin',
  'admin',
  'cart',
  'checkout',
  'account',
  'password',
  'privacy',
  'terms',
  'cookie'
];

export function isValidBusinessEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (clean.length < 5 || clean.length > 150) return false;
  if (IGNORED_EMAIL_EXTENSIONS.test(clean)) return false;
  const atIndex = clean.lastIndexOf('@');
  if (atIndex <= 0) return false;
  const domain = clean.slice(atIndex + 1);
  if (IGNORED_EMAIL_DOMAINS.has(domain)) return false;
  if (domain.includes('..') || !domain.includes('.')) return false;
  if (clean.startsWith('noreply@') || clean.startsWith('no-reply@')) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(clean);
}

function classifySocialUrl(rawHref, baseUrl) {
  try {
    const resolved = new URL(rawHref, baseUrl);
    const host = resolved.hostname.toLowerCase().replace(/^www\./, '');
    const path = resolved.pathname.toLowerCase();

    // Ignore generic share/intent links or bare homepages
    if (
      path === '/' ||
      path === '' ||
      path.includes('/sharer') ||
      path.includes('/share') ||
      path.includes('/intent/')
    ) {
      return null;
    }

    if (host === 'facebook.com' || host === 'fb.com' || host === 'm.facebook.com') {
      return { platform: 'facebook', url: resolved.toString() };
    }
    if (host === 'instagram.com') {
      return { platform: 'instagram', url: resolved.toString() };
    }
    if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) {
      return { platform: 'linkedin', url: resolved.toString() };
    }
    if (host === 'twitter.com' || host === 'x.com') {
      return { platform: 'twitter', url: resolved.toString() };
    }
    return null;
  } catch {
    return null;
  }
}

export function extractContactsFromHtml(html, pageUrl) {
  const $ = cheerio.load(html || '');
  const emailsMap = new Map();
  const phonesSet = new Set();
  const socialLinks = {
    facebook: null,
    instagram: null,
    linkedin: null,
    twitter: null
  };
  const candidateLinks = [];

  // 1. Extract mailto:, tel:, social links, and relevant internal links
  $('a[href]').each((_idx, el) => {
    const href = ($(el).attr('href') || '').trim();
    const linkText = $(el).text().trim().toLowerCase();
    if (!href) return;

    if (href.toLowerCase().startsWith('mailto:')) {
      const rawEmail = href.slice(7).split('?')[0].trim().toLowerCase();
      if (isValidBusinessEmail(rawEmail) && !emailsMap.has(rawEmail)) {
        emailsMap.set(rawEmail, { address: rawEmail, sourceUrl: pageUrl });
      }
      return;
    }

    if (href.toLowerCase().startsWith('tel:')) {
      const rawPhone = href.slice(4).split('?')[0].trim();
      const digits = rawPhone.replace(/\D/g, '');
      if (digits.length >= 7 && digits.length <= 15) {
        phonesSet.add(rawPhone);
      }
      return;
    }

    const social = classifySocialUrl(href, pageUrl);
    if (social && !socialLinks[social.platform]) {
      socialLinks[social.platform] = social.url;
      return;
    }

    // Check internal Contact / About page links
    try {
      const base = new URL(pageUrl);
      const target = new URL(href, pageUrl);
      if (target.origin !== base.origin) return;
      if (target.pathname === base.pathname && target.search === base.search) return;

      const combined = `${target.pathname.toLowerCase()} ${linkText}`;
      if (EXCLUDED_PAGE_KEYWORDS.some((kw) => combined.includes(kw))) return;
      if (RELEVANT_PAGE_KEYWORDS.some((kw) => combined.includes(kw))) {
        target.hash = '';
        candidateLinks.push(target.toString());
      }
    } catch {
      // Ignore malformed relative hrefs
    }
  });

  // 2. Extract visible text emails (strip scripts/styles first and separate adjacent tags with spaces)
  $('script, style, noscript, template').remove();
  const bodyHtml = $('body').html() || $.html() || '';
  const visibleText = cheerio.load(bodyHtml.replace(/</g, ' <')).text();
  const textMatches = visibleText.match(EMAIL_REGEX) || [];
  for (const match of textMatches) {
    const clean = match.trim().toLowerCase();
    if (isValidBusinessEmail(clean) && !emailsMap.has(clean)) {
      emailsMap.set(clean, { address: clean, sourceUrl: pageUrl });
    }
  }

  // Detect probable JS-rendered SPA shell with zero extracted text
  const bodyLength = visibleText.replace(/\s+/g, ' ').trim().length;
  const looksLikeSpaShell =
    bodyLength < 120 &&
    ($('div#root').length > 0 || $('div#app').length > 0 || $('div#__next').length > 0);

  return {
    emails: Array.from(emailsMap.values()),
    phones: Array.from(phonesSet),
    socialLinks,
    relevantLinks: Array.from(new Set(candidateLinks)),
    looksLikeSpaShell
  };
}
