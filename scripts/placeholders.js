/*
 * Copyright 2025 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */

/*
 * Training example only: placeholder replacement is not a complete or fully
 * tested solution.
 */
import { normalizePlaceholderKey } from './placeholder-utils.js';

/**
 * Fetches placeholder strings from the root or a locale folder.
 * @param {string} [prefix] Folder containing placeholders.json; defaults to the site root
 * @returns {Promise<Record<string, string>>} Placeholder values keyed by camel-cased names
 */
// eslint-disable-next-line import/prefer-default-export
export async function fetchPlaceholders(prefix = 'default') {
  const cache = window.placeholders || (window.placeholders = {});
  if (!cache[prefix]) {
    const path = prefix === 'default' ? '/placeholders.json' : `/${prefix}/placeholders.json`;
    cache[prefix] = fetch(path)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to load ${path}: ${response.status} ${response.statusText}`);
        }
        return response.json();
      })
      .then((json) => {
        if (!Array.isArray(json.data)) {
          throw new Error(`Invalid placeholders data in ${path}`);
        }
        const values = {};
        json.data
          .filter((placeholder) => placeholder.Key)
          .forEach((placeholder) => {
            values[normalizePlaceholderKey(placeholder.Key)] = placeholder.Text;
          });
        cache[prefix] = values;
        return values;
      })
      .catch((error) => {
        delete cache[prefix];
        throw error;
      });
  }
  return cache[prefix];
}
