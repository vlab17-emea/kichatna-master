# Kichatna

A project for advanced Experience Workspace training courses.

## Description

Based on aem-boilerplate, themed to the fictional mountan clothing brand Kichatna.  Some simple devlopment to illustrate common non-standard functionality.

Content available at:

- https://main--kichatna-master--vlab17-emea.aem.live/
- https://da.live/#/vlab17-emea/kichatna-master

## Language switcher

The header adds a French option on English pages only when the matching `/fr/` page is available. For example, `/store-finder` links to `/fr/store-finder`, and `/` links to `/fr/`. On pages under `/fr/`, the header instead shows an English link that removes the `/fr` prefix. Both links preserve the current query string and hash.

The switcher only navigates between page URLs; it does not automatically localize the header or footer content. Those fragments default to `/nav` and `/footer`. Set the page `nav` and `footer` metadata to localized fragment paths when needed.

## Placeholders

Create a `placeholders` spreadsheet in Google Docs or `placeholders.xlsx` in SharePoint, with `Key` and `Text` columns. Store it at the project root, or in a locale folder such as `fr/` for localized pages. A page under `/fr/` reads `/fr/placeholders.json`; keep the spreadsheet name `placeholders`, rather than naming it `placeholders-fr`. See the [EDS placeholders documentation](https://www.aem.live/docs/placeholders).

Use a key in authored text as `{{key}}`; spaces and dashes in keys are supported, for example `{{support-email}}`. Site code replaces tokens in page text, including fragments, header, and footer. Tokens inside code/preformatted content and HTML attributes are left unchanged.

## Store finder

Add a `store-finder` block with one row per location. Each row can contain a `da.live/form#/org/site/stores/...` URL or a direct store JSON API URL; the `.json` suffix is optional. DA form URLs are used to construct the corresponding Store API URL; the form's HTML is not fetched. The block fetches and parses JSON from the API, expecting `data.address` and an optional `data.name` (otherwise it uses the city and country as the label). Paths may be nested by country or language. Add a row for each new store because the source API does not expose folder listings.
