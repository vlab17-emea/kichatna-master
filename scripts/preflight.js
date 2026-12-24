/*
 * Training example only: this custom check is not a complete or fully tested
 * solution.
 */
import { getMetadata } from './aem.js';
import {
  buildPlaceholderResults,
  extractPlaceholderTokens,
  getPlaceholderPrefix,
  getPlaceholderSheetPath,
  readPlaceholderSheet,
} from './placeholder-utils.js';

const PREFLIGHT_TITLE = 'Required placeholders are available in the target environment';
const REQUEST_TIMEOUT_MS = 10000;

function getTargetEnvironment(location) {
  if (location.hostname.endsWith('.aem.page')) return 'preview';
  if (location.hostname.endsWith('.aem.live')) return 'live';
  return null;
}

function getDraftOrigin(location) {
  if (location.hostname.endsWith('.preview.da.live')) return location.origin;
  if (location.hostname.endsWith('.aem.page') || location.hostname.endsWith('.aem.live')) {
    return location.origin.replace(
      /\.(?:aem\.page|aem\.live)(?::\d+)?$/i,
      '.preview.da.live',
    );
  }
  return null;
}

function getTargetOrigin(location, environment) {
  if (getTargetEnvironment(location)) return location.origin;
  if (location.hostname.endsWith('.preview.da.live')) {
    const suffix = environment === 'preview' ? '.aem.page' : '.aem.live';
    return location.origin.replace(/\.preview\.da\.live(?::\d+)?$/i, suffix);
  }
  return null;
}

function addCacheBuster(url, suffix) {
  const cacheBusted = new URL(url);
  cacheBusted.searchParams.set('_preflight', `${Date.now()}-${suffix}`);
  return cacheBusted.href;
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
}

async function fetchMarkup(url) {
  const response = await fetchWithTimeout(addCacheBuster(url, 'markup'), { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`);
  }
  return response.text();
}

function extractTokensFromRoot(root) {
  const tokens = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.parentElement.closest('script, style, textarea, pre, code')) {
      tokens.push(...extractPlaceholderTokens(node.textContent));
    }
  }
  return tokens;
}

function extractTokens(markup) {
  const parsed = new DOMParser().parseFromString(markup, 'text/html');
  return extractTokensFromRoot(parsed.body);
}

function getFragmentPath(metadataName, defaultPath, pageDocument, draftOrigin) {
  const metadataPath = pageDocument.querySelector(`meta[name="${metadataName}"]`)?.content
    || getMetadata(metadataName);
  return metadataPath ? new URL(metadataPath, draftOrigin).pathname : defaultPath;
}

function getPlainFragmentUrl(path, origin) {
  const normalizedPath = path.replace(/\/+$/, '');
  return new URL(`${normalizedPath}.plain.html`, origin).href;
}

function getPlainPageUrl(pathname, origin) {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/index';
  return new URL(`${normalizedPath}.plain.html`, origin).href;
}

function makeUnverifiableResult(environment, prefix, reason, tokens = []) {
  const locale = prefix === 'default' ? 'en' : prefix;
  const listedTokens = [...new Set(tokens.map((token) => token.trim()).filter(Boolean))]
    .map((token) => `{{${token}}}`)
    .join(', ');
  const tokenMessage = listedTokens ? ` Tokens found on the page: ${listedTokens}.` : '';
  return [{
    id: `required-placeholders-${environment || 'unknown'}-${locale}-could-not-verify`,
    title: PREFLIGHT_TITLE,
    alignment: 'NA',
    reasoning: `Could not verify the ${locale} placeholders for ${environment || 'the current'} environment. ${reason}${tokenMessage}`,
    suggestions: 'Run preflight on the site preview or live domain and retry.',
  }];
}

async function checkPlaceholders() {
  const { location } = window;
  const environment = getTargetEnvironment(location);
  const prefix = getPlaceholderPrefix(location.pathname);
  const sheetPath = getPlaceholderSheetPath(prefix);
  const draftOrigin = getDraftOrigin(location);
  const tokens = [
    ...(window.hlx?.placeholderTokens || []),
    ...extractTokensFromRoot(document.body),
  ];

  if (!draftOrigin) {
    return makeUnverifiableResult(
      environment,
      prefix,
      'The current host cannot access the authored page snapshot or identify a target environment.',
      tokens,
    );
  }

  try {
    const pageMarkup = await fetchMarkup(getPlainPageUrl(location.pathname, draftOrigin));
    const pageDocument = new DOMParser().parseFromString(pageMarkup, 'text/html');
    if (!pageMarkup.trim()) {
      throw new Error('The page response is empty.');
    }
    tokens.push(...extractTokens(pageMarkup));

    const fragmentPaths = [
      getFragmentPath('nav', '/nav', pageDocument, draftOrigin),
      getFragmentPath('footer', '/footer', pageDocument, draftOrigin),
    ];
    const fragmentUrls = fragmentPaths.map((path) => getPlainFragmentUrl(path, draftOrigin));
    const fragments = await Promise.all(fragmentUrls.map((url) => fetchMarkup(url)));
    fragments.forEach((fragment) => tokens.push(...extractTokens(fragment)));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return makeUnverifiableResult(
      environment,
      prefix,
      `Could not inspect the page, navigation, or footer markup: ${reason}`,
      tokens,
    );
  }

  const targetEnvironments = environment ? [environment] : ['preview', 'live'];
  const targetSheetUrls = targetEnvironments.map((targetEnvironment) => (
    new URL(sheetPath, getTargetOrigin(location, targetEnvironment)).href
  ));
  const authoredSheetUrl = new URL(sheetPath, draftOrigin).href;
  const fetcher = (url, options) => fetchWithTimeout(addCacheBuster(url, 'sheet'), options);

  const [authoredSheet, ...targetSheets] = await Promise.all([
    readPlaceholderSheet(authoredSheetUrl, fetcher),
    ...targetSheetUrls.map((url) => readPlaceholderSheet(url, fetcher)),
  ]);
  return targetSheets.flatMap((targetSheet, index) => buildPlaceholderResults({
    tokens,
    prefix,
    environment: targetEnvironments[index],
    targetSheet,
    authoredSheet,
  }));
}

export default function registerPreflight() {
  window.aem = window.aem || {};
  window.aem.preflight = checkPlaceholders;
}
