/*
 * Training example only: placeholder utilities are not a complete or fully
 * tested solution.
 */
export function normalizePlaceholderKey(name) {
  return typeof name === 'string'
    ? name
      .toLowerCase()
      .replace(/[^0-9a-z]/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .replace(/-([a-z])/g, (match, letter) => letter.toUpperCase())
    : '';
}

export function extractPlaceholderTokens(text) {
  return [...text.matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)]
    .map((match) => match[1].trim())
    .filter(Boolean);
}

export function getPlaceholderLookupKey(name, values) {
  const trimmed = name.trim();
  const hasDirectValue = values instanceof Map
    ? values.has(trimmed)
    : values[trimmed] !== undefined;
  return hasDirectValue ? trimmed : normalizePlaceholderKey(trimmed);
}

export function getPlaceholderPrefix(pathname) {
  const firstPathSegment = pathname.split('/').filter(Boolean)[0];
  return /^[a-z]{2}(?:-[a-z]{2})?$/.test(firstPathSegment) ? firstPathSegment : 'default';
}

export function getPlaceholderLocale(prefix) {
  return prefix === 'default' ? 'en' : prefix;
}

export function getPlaceholderSheetPath(prefix) {
  return prefix === 'default' ? '/placeholders.json' : `/${prefix}/placeholders.json`;
}

export function getPlaceholderMap(sheet) {
  if (!sheet || !Array.isArray(sheet.data)) {
    throw new Error('The response is not a placeholders sheet.');
  }

  const values = new Map();
  sheet.data.forEach((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) || typeof entry.Key !== 'string') {
      throw new Error('The placeholders sheet contains an invalid row.');
    }
    const key = normalizePlaceholderKey(entry.Key);
    if (key) values.set(key, entry.Text);
  });
  return values;
}

export async function readPlaceholderSheet(url, fetcher) {
  try {
    const response = await fetcher(url, { cache: 'no-store' });
    if (response.status === 404) return { status: 'not-found' };
    if (!response.ok) {
      return {
        status: 'error',
        reason: `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`,
      };
    }

    const sheet = await response.json();
    getPlaceholderMap(sheet);
    return { status: 'available', sheet };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { status: 'error', reason: reason || 'The request could not be completed.' };
  }
}

export function buildPlaceholderResults({
  tokens,
  prefix,
  environment,
  targetSheet,
  authoredSheet,
}) {
  const locale = getPlaceholderLocale(prefix);
  const sheetPath = getPlaceholderSheetPath(prefix);
  const title = 'Required placeholders are available in the target environment';
  const idPrefix = `required-placeholders-${environment}-${locale}`;
  const action = environment === 'live' ? 'Publish' : 'Preview';
  const result = (suffix, alignment, reasoning, suggestions) => {
    const check = {
      id: `${idPrefix}-${suffix}`,
      title,
      alignment,
      reasoning,
    };
    if (suggestions) check.suggestions = suggestions;
    return check;
  };

  if (targetSheet.status === 'not-found') {
    return [result(
      'sheet-not-published',
      'NO',
      `The ${locale} placeholders sheet is not published to ${environment}.`,
      `${action} ${sheetPath} in Experience Workspace.`,
    )];
  }

  if (targetSheet.status !== 'available') {
    const listedTokens = [...new Set(tokens.map((token) => token.trim()).filter(Boolean))]
      .map((token) => `{{${token}}}`)
      .join(', ');
    const tokenMessage = listedTokens ? ` Tokens found on the page: ${listedTokens}.` : '';
    return [result(
      'could-not-verify-target',
      'NA',
      `Could not verify the ${locale} placeholders sheet in ${environment} (locale: ${locale}). ${targetSheet.reason || 'The sheet could not be read.'}${tokenMessage}`,
      `Check that ${sheetPath} is available in the ${environment} environment.`,
    )];
  }

  const target = getPlaceholderMap(targetSheet.sheet);
  const authored = authoredSheet.status === 'available'
    ? getPlaceholderMap(authoredSheet.sheet)
    : new Map();
  const uniqueTokens = new Map();
  tokens.forEach((token) => {
    const trimmed = token.trim();
    const targetKey = getPlaceholderLookupKey(trimmed, target);
    const authoredKey = getPlaceholderLookupKey(trimmed, authored);
    const key = target.has(targetKey) ? targetKey : authoredKey;
    if (trimmed && key && !uniqueTokens.has(key)) uniqueTokens.set(key, trimmed);
  });

  const unpublished = [];
  const missing = [];
  const unverifiable = [];
  const empty = [];
  uniqueTokens.forEach((token) => {
    const targetKey = getPlaceholderLookupKey(token, target);
    if (target.has(targetKey)) {
      const value = target.get(targetKey);
      if (typeof value !== 'string' || !value.trim()) empty.push(token);
    } else if (authoredSheet.status === 'error') {
      unverifiable.push(token);
    } else if (authored.has(getPlaceholderLookupKey(token, authored))) {
      unpublished.push(token);
    } else {
      missing.push(token);
    }
  });

  const results = [];
  if (unpublished.length) {
    results.push(result(
      'unpublished-keys',
      'NO',
      `${unpublished.map((key) => `{{${key}}}`).join(', ')} ${unpublished.length === 1 ? 'is' : 'are'} in the authored sheet but not published to ${environment} (locale: ${locale}). The editor looks correct, but visitors won't see this text.`,
      `${action} ${sheetPath} and run the check again.`,
    ));
  }
  if (missing.length) {
    results.push(result(
      'missing-keys',
      'NO',
      `${missing.map((key) => `{{${key}}}`).join(', ')} ${missing.length === 1 ? "doesn't" : "don't"} exist in the placeholders sheet (locale: ${locale}; environment: ${environment}).`,
      `Add the missing keys to ${sheetPath}, then ${action.toLowerCase()} the sheet.`,
    ));
  }
  if (unverifiable.length) {
    results.push(result(
      'could-not-verify-authored',
      'NA',
      `Could not verify whether ${unverifiable.map((key) => `{{${key}}}`).join(', ')} exist in the authored placeholders sheet (locale: ${locale}; environment: ${environment}).`,
      `Make the authored ${sheetPath} available, then run the check again.`,
    ));
  }
  if (empty.length) {
    results.push(result(
      'empty-text',
      'NA',
      `Warning: ${empty.map((key) => `{{${key}}}`).join(', ')} ${empty.length === 1 ? 'has' : 'have'} empty text (locale: ${locale}; environment: ${environment}).`,
      `Add text for the listed keys in ${sheetPath}.`,
    ));
  }

  if (!unpublished.length && !missing.length && !unverifiable.length) {
    const summary = uniqueTokens.size
      ? `All ${uniqueTokens.size} placeholder token${uniqueTokens.size === 1 ? ' is' : 's are'} available in ${environment} (locale: ${locale}).`
      : `No placeholder tokens were found on the page or its navigation and footer fragments (locale: ${locale}; environment: ${environment}).`;
    results.unshift(result('available', 'YES', summary));
  }

  return results;
}
