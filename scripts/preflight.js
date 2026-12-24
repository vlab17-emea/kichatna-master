import { getMetadata } from './aem.js';
/* eslint-disable import/extensions */
import {
  buildPlaceholderResults,
  getPlaceholderPrefix,
  getPlaceholderSheetPath,
  readPlaceholderSheet,
} from './placeholder-utils.mjs';
/* eslint-enable import/extensions */

const PREFLIGHT_TITLE = 'Required placeholders are available in the target environment';
const REQUEST_TIMEOUT_MS = 10000;

function getTargetEnvironment(location) {
  if (location.hostname.endsWith('.aem.page')) return 'preview';
  if (location.hostname.endsWith('.aem.live')) return 'live';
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

function extractTokens(markup) {
  const parsed = new DOMParser().parseFromString(markup, 'text/html');
  const tokens = [];
  const walker = document.createTreeWalker(parsed.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.parentElement.closest('script, style, textarea, pre, code')) {
      const matches = [...node.textContent.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)];
      tokens.push(...matches.map((match) => match[1]));
    }
  }
  return tokens;
}

function getFragmentPath(metadataName, defaultPath) {
  const metadataPath = getMetadata(metadataName);
  return metadataPath ? new URL(metadataPath, window.location).pathname : defaultPath;
}

function getPlainFragmentUrl(path) {
  const normalizedPath = path.replace(/\/+$/, '');
  return new URL(`${normalizedPath}.plain.html`, window.location.origin).href;
}

function makeUnverifiableResult(environment, prefix, reason) {
  const locale = prefix === 'default' ? 'en' : prefix;
  return [{
    id: `required-placeholders-${environment || 'unknown'}-${locale}-could-not-verify`,
    title: PREFLIGHT_TITLE,
    alignment: 'NO',
    reasoning: `Could not verify the ${locale} placeholders for ${environment || 'the current'} environment. ${reason}`,
    suggestions: ['Run preflight on the site preview or live domain and retry.'],
  }];
}

async function checkPlaceholders() {
  const { location } = window;
  const environment = getTargetEnvironment(location);
  const prefix = getPlaceholderPrefix(location.pathname);
  const sheetPath = getPlaceholderSheetPath(prefix);

  if (!environment) {
    return makeUnverifiableResult(
      environment,
      prefix,
      'The current host does not identify a target environment; use the matching .aem.page or .aem.live domain.',
    );
  }

  let tokens;
  try {
    const pageMarkup = await fetchMarkup(location.href);
    const pageDocument = new DOMParser().parseFromString(pageMarkup, 'text/html');
    if (!pageDocument.querySelector('main')) {
      throw new Error('The page response does not contain a main element.');
    }
    tokens = extractTokens(pageMarkup);

    const fragmentPaths = [
      getFragmentPath('nav', '/nav'),
      getFragmentPath('footer', '/footer'),
    ];
    const fragmentUrls = fragmentPaths.map((path) => getPlainFragmentUrl(path));
    const fragments = await Promise.all(fragmentUrls.map((url) => fetchMarkup(url)));
    fragments.forEach((fragment) => tokens.push(...extractTokens(fragment)));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return makeUnverifiableResult(
      environment,
      prefix,
      `Could not inspect the page, navigation, or footer markup: ${reason}`,
    );
  }

  const targetSheetUrl = new URL(sheetPath, location.origin).href;
  const authoredOrigin = location.origin.replace(
    /\.(?:aem\.page|aem\.live)(?::\d+)?$/i,
    '.preview.da.live',
  );
  const authoredSheetUrl = new URL(sheetPath, authoredOrigin).href;
  const fetcher = (url, options) => fetchWithTimeout(addCacheBuster(url, 'sheet'), options);

  const [targetSheet, authoredSheet] = await Promise.all([
    readPlaceholderSheet(targetSheetUrl, fetcher),
    readPlaceholderSheet(authoredSheetUrl, fetcher),
  ]);
  return buildPlaceholderResults({
    tokens,
    prefix,
    environment,
    targetSheet,
    authoredSheet,
  });
}

export default function registerPreflight() {
  window.aem = window.aem || {};
  window.aem.preflight = checkPlaceholders;
}
