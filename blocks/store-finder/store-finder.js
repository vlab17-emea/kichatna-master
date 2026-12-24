/*
 * Training example only: this block is not a complete or fully tested
 * solution.
 */
const STORE_API_ORIGIN = 'https://da-sc.adobeaem.workers.dev';

function getStorePaths(block) {
  return [...block.children].flatMap((row) => {
    const cells = [...row.children];
    if (!cells.length) return [];
    const isLabeledPath = cells.length > 1
      && cells[0].textContent.trim().toLowerCase() === 'store json path';
    const value = isLabeledPath ? cells[1] : cells[0];
    const link = value.querySelector('a[href]');
    const path = link ? link.href : value.textContent.trim();
    return path ? [path] : [];
  });
}

function getStoreUrl(path) {
  let url = new URL(path, window.location.href);
  if (url.hostname === 'da.live' && url.pathname === '/form') {
    const segments = decodeURIComponent(url.hash.slice(1)).split('/').filter(Boolean);
    const [org, site, ...storePath] = segments;
    if (!org || !site || !storePath.includes('stores')) {
      throw new Error(`Invalid store form URL: ${path}`);
    }
    url = new URL(STORE_API_ORIGIN);
    url.pathname = `/live/${org}/${site}/${storePath.join('/')}`;
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error(`Unsupported store URL protocol: ${url.protocol}`);
  }
  if (!url.pathname.toLowerCase().endsWith('.json')) url.pathname += '.json';
  return url;
}

async function fetchStore(path) {
  const url = getStoreUrl(path);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load ${url.href}: ${response.status} ${response.statusText}`);
  }
  const json = await response.json();
  const store = json.data;
  if (!store || !store.address || typeof store.address !== 'object') {
    throw new Error(`Invalid store data from ${url.href}`);
  }
  const { address } = store;
  const fallbackName = [address.city, address.country].filter(Boolean).join(', ');
  const name = typeof store.name === 'string' && store.name.trim()
    ? store.name.trim()
    : fallbackName;
  if (!name) throw new Error(`Store name is missing from ${url.href}`);
  return { name, address };
}

function getAddressLines(address) {
  return [
    address.street,
    [address.postalCode, address.city]
      .filter((part) => part !== undefined && part !== null && part !== '')
      .join(' '),
    address.region,
    address.country,
  ].filter((line) => line !== undefined && line !== null && line !== '');
}

function renderStoreDetails(container, store) {
  const heading = document.createElement('h2');
  heading.textContent = store.name;

  const address = document.createElement('address');
  getAddressLines(store.address).forEach((line, index, lines) => {
    address.append(document.createTextNode(String(line)));
    if (index < lines.length - 1) address.append(document.createElement('br'));
  });

  container.replaceChildren(heading, address);
}

async function loadStores(block, paths, select, status, details) {
  status.textContent = 'Loading store locations…';
  const results = await Promise.allSettled(paths.map(fetchStore));
  if (!block.isConnected) return;

  const stores = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      stores.push(result.value);
    } else {
      // eslint-disable-next-line no-console
      console.error(`Store JSON path failed: ${paths[index]}`, result.reason);
    }
  });

  if (!stores.length) {
    select.disabled = true;
    status.textContent = 'No store locations could be loaded.';
    return;
  }

  const prompt = document.createElement('option');
  prompt.value = '';
  prompt.textContent = 'Choose a store location';
  prompt.selected = true;
  select.replaceChildren(prompt);
  stores.forEach((store, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = store.name;
    select.append(option);
  });
  select.disabled = false;
  status.textContent = results.length === stores.length
    ? `${stores.length} store locations available.`
    : 'Some store locations could not be loaded.';

  select.addEventListener('change', () => {
    const store = select.value === '' ? null : stores[Number(select.value)];
    if (store) {
      renderStoreDetails(details, store);
    } else {
      details.replaceChildren();
    }
  });
}

function loadWhenVisible(block, paths, select, status, details) {
  if (!paths.length) {
    status.textContent = 'Add a Store JSON path to configure store locations.';
    return;
  }

  if (!('IntersectionObserver' in window)) {
    loadStores(block, paths, select, status, details);
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      if (block.isConnected) loadStores(block, paths, select, status, details);
    }
  });
  observer.observe(block);
}

export default function decorate(block) {
  if (block.querySelector(':scope > .store-finder-app')) return;

  const paths = getStorePaths(block);
  const app = document.createElement('div');
  app.className = 'store-finder-app';

  const label = document.createElement('label');
  label.className = 'store-finder-label';
  label.append(document.createTextNode('Choose a location'));

  const select = document.createElement('select');
  select.disabled = true;
  label.append(select);

  const status = document.createElement('p');
  status.className = 'store-finder-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  const details = document.createElement('div');
  details.className = 'store-finder-details';
  details.setAttribute('aria-live', 'polite');

  app.append(label, status, details);

  const settings = document.createElement('details');
  settings.className = 'store-finder-settings';
  const summary = document.createElement('summary');
  summary.textContent = 'Store finder settings';
  const config = document.createElement('div');
  config.className = 'store-finder-config';
  [...block.children].forEach((row) => config.append(row));
  settings.append(summary, config);

  block.append(app, settings);
  loadWhenVisible(block, paths, select, status, details);
}
