# Kichatna

> **Training purposes only.** Kichatna exists to support administration and advanced authoring training; it is not a development demonstrator. Its custom code is developed to a sufficient standard for training, but should not be assumed to be a complete or fully tested solution.

A project for advanced Experience Workspace training courses.

## Description

Based on aem-boilerplate, themed to the fictional mountan clothing brand Kichatna.  Some simple devlopment to illustrate common non-standard functionality.

Content available at:

- https://main--kichatna-master--vlab17-emea.aem.live/
- https://da.live/#/vlab17-emea/kichatna-master

## Workshop setup

### Student sites

1. Upload the logo assets to AEM Assets and configure the integration in the da.live Org config.
2. In Github, create public forks of [kitchatna-no-delete](https://github.com/vlab17-emea/kitchatna-no-delete), one for each student site (`kichatna1` through `kichatnaN+2`) (assuming 2 MSM demo sites).
3. Use AEMSync in GitHub with the default options to create the da.live sites. Immediately add a simple `index` page to each site; this appeared to make the folder visible to the AI assistant.
4. For non-MSM student sites, use the provided site description PDF, either the direct upload (not working at the time of writing) or the copy in AEM Assets.

>  As of Dec 26, attempts to use a single repo for all sites (sourcebus) worked, but prevented some of the DA functionality working, e.g. MSM.  One repo per student site definitely works.

### MSM demo sites

Create a public fork named `kichatna-master` for the instructor site, create a site from it as above. Create an Org config in DA.live sheet named `msm` with columns `base`, `satellite`, and `title`, and add:

| base | satellite | title |
| --- | --- | --- |
| `kichatna-master` |  | Kichatna Base |
| `kichatna-master` | `kichatna1` | Kichatna 1 |
| `kichatna-master` | `kichatna2` | Kichatna 2 |

On the master and satellite sites, add this entry to each site's `prepare` sheet:

| title | path | icon | ref |
| --- | --- | --- | --- |
| Multi-site Manager | `https://main--aem-apps--adobe-rnd.aem.page/tools/plugins/msm/msm.html` | `https://da.live/blocks/edit/img/S2_Icon_GlobeGrid_20_N.svg#S2_Icon_GlobeGrid` |  |

In the site admin at [tools.aem.live](https://tools.aem.live), update the content path of the **satellite** sites (not kichatna-master) to `https://da-msm.adobeaem.workers.dev/vlab17-emea/kichatna-master`.

---

## Custom development added to the boilerplate - how to use

### Language switcher

Used as a simple example of customization needed for multi-language.

The header adds a French option on English pages only when the matching `/fr/` page is available. For example, `/store-finder` links to `/fr/store-finder`, and `/` links to `/fr/`. On pages under `/fr/`, the header instead shows an English link that removes the `/fr` prefix. Both links preserve the current query string and hash.

The switcher only navigates between page URLs; it does not automatically localize the header or footer content. Those fragments default to `/nav` and `/footer`. Set the page `nav` and `footer` metadata to localized fragment paths when needed.

### Placeholders

Very common functionality, so added for authoring realism

In DA.live, create a `placeholders` sheet with `Key` and `Text` columns at the site root. For localized pages, create another `placeholders` sheet in the locale folder, such as `/fr/`. A page under `/fr/` reads `/fr/placeholders.json`; keep the sheet name `placeholders`, rather than naming it `placeholders-fr`. See the [EDS placeholders documentation](https://www.aem.live/docs/placeholders).

Use a key in authored text as `{{key}}`; spaces and dashes in keys are supported, for example `{{support-email}}`. Site code replaces tokens in page text, including fragments, header, and footer. Tokens inside code/preformatted content and HTML attributes are left unchanged.

### Store finder

Very simple headless consumer used to illustrate the use of structured data.

Add a `store-finder` block with one row per location. Each row can contain a `da.live/form#/org/site/stores/...` URL or a direct store JSON API URL; the `.json` suffix is optional. DA form URLs are used to construct the corresponding Store API URL; the form's HTML is not fetched. The block fetches and parses JSON from the API, expecting `data.address` and an optional `data.name` (otherwise it uses the city and country as the label). Paths may be nested by country or language. Add a row for each new store because the source API does not expose folder listings.

### Placeholder preflight check

Used to illustrate custom preflight checks and the use of Experience Context.

Before using the check, configure an active Experience Context brand named **Kichatna**. Under **Enterprise Knowledge > Domains**, make sure these domains are listed and active, and sign in to Experience Workspace with the same IMS organization:

- **Live Preview:** `https://main--kichatna-master--vlab17-emea.preview.da.live`
- **Preview:** `https://main--kichatna-master--vlab17-emea.aem.page`
- **Publish:** `https://main--kichatna-master--vlab17-emea.aem.live`

The site registers an Experience Workspace custom preflight check for placeholder tokens. It records tokens before runtime replacement and scans the page plus its navigation/footer fragments from the draft snapshot, then compares them with the sheet served by the target environment. The site code uses the same key normalization and locale-path rule as its runtime placeholder replacement.

The check identifies `preview` from an `.aem.page` host and `live` from an `.aem.live` host. On `.preview.da.live`, where the action context is unknown, it checks both environments.

The browser must be allowed to read each target placeholder sheet cross-origin. In the [AEM Header Editor](https://labs.aem.live/tools/headers-edit/index.html), add a response header for every placeholder sheet:

- Path: `/placeholders.json`
- Header name/type: `Access-Control-Allow-Origin`
- Value: `https://main--kichatna-master--vlab17-emea.preview.da.live`

Repeat for each localized sheet, for example path `/fr/placeholders.json`. Use the exact Live Preview origin for the site and branch being checked; do not use `*`. If a sheet cannot be read (for example, because of CORS or a network error), the check reports “could not verify” as Not applicable, not as a failure; an actual 404 still fails. The preflight API supports Pass, Fail, and Not applicable but no Warning status, so empty placeholder text is shown as a non-blocking “Warning” under Not applicable. See the [Experience Workspace preflight documentation](https://www.aem.live/docs/ew/administering/preflight) and [custom HTTP headers documentation](https://www.aem.live/docs/custom-headers).

Run the unit tests with `npm test`.
