# Your Project's Title...
Your project's description...

## Environments
- Preview: https://main--kitchatna-no-delete--vlab17-emea.aem.page/
- Live: https://main--kitchatna-no-delete--vlab17-emea.aem.live/

## Documentation

Before using the aem-boilerplate, we recommend you to go through the documentation on https://www.aem.live/docs/ and more specifically:
1. [Developer Tutorial](https://www.aem.live/developer/tutorial)
2. [The Anatomy of a Project](https://www.aem.live/developer/anatomy-of-a-project)
3. [Web Performance](https://www.aem.live/developer/keeping-it-100)
4. [Markup, Sections, Blocks, and Auto Blocking](https://www.aem.live/developer/markup-sections-blocks)

## Installation

```sh
npm i
```

## Linting

```sh
npm run lint
```

## Local development

1. Create a new repository based on the `aem-boilerplate` template
1. Add the [AEM Code Sync GitHub App](https://github.com/apps/aem-code-sync) to the repository
1. Install the [AEM CLI](https://github.com/adobe/helix-cli): `npm install -g @adobe/aem-cli`
1. Start AEM Proxy: `aem up` (opens your browser at `http://localhost:3000`)
1. Open the `kitchatna-no-delete` directory in your favorite IDE and start coding :)

## Placeholders

Create a `placeholders` spreadsheet in Google Docs or `placeholders.xlsx` in SharePoint, with `Key` and `Text` columns. Store it at the project root, or in a locale folder such as `fr/` for localized pages. A page under `/fr/` reads `/fr/placeholders.json`; keep the spreadsheet name `placeholders`, rather than naming it `placeholders-fr`. See the [EDS placeholders documentation](https://www.aem.live/docs/placeholders).

Use a key in authored text as `{{key}}`; spaces and dashes in keys are supported, for example `{{support-email}}`. Site code replaces tokens in page text, including fragments, header, and footer. Tokens inside code/preformatted content and HTML attributes are left unchanged.

## Store finder

Add a `store-finder` block with one row per location. Each row can contain a `da.live/form#/org/site/stores/...` URL or a direct store JSON API URL; the `.json` suffix is optional. DA form URLs are converted to the corresponding store API URL. Paths may be nested by country or language. Add a row for each new store because the source API does not expose folder listings.
