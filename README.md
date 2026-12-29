# GudForm for EmDash

A thin connector so an [EmDash](https://emdashcms.com) site can embed forms hosted on [GudForm](https://www.gudform.com). Form building, publishing, responses, and analytics stay on gudform.com. Editing a form there does not require a site redeploy.

EmDash already ships a first-party Forms plugin that stores submissions in your site. Use this connector when you want GudForm's visual builder and the response views on gudform.com.

This repository is not published to npm or the EmDash registry yet. Install from a local path or a git checkout. The plugin manifest omits `publisher` until the first `emdash-plugin publish`, which writes the signed-in account's DID. CLI 0.13.9 still requires that field for validate, build, and bundle; those npm scripts stub a DID for the check and restore the file.

## Packages

| Package                       | Role                                                                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `@gudlab/gudform-emdash`      | Sandboxed registry plugin. Lists forms in the EmDash admin, copies embed snippets, shows recent responses on the dashboard. |
| `@gudlab/gudform-emdash-site` | Native companion for the public site. Registers a `gudform` Portable Text block and exports `GudForm.astro`.                |

A sandboxed registry plugin cannot inject HTML, scripts, or Portable Text renderers. The CLI also rejects `admin.portableTextBlocks` on sandboxed plugins. That is why the site package is native and trusted by the host build.

Requires EmDash 1.3 or later (tested against 1.8).

## Sign up

Create an account at [gudform.com](https://www.gudform.com). Then create an API key under Dashboard, Settings, API keys. Keys start with `ff_` and are shown once.

## Admin plugin

The admin plugin calls `https://www.gudform.com/api/v1` from the Cloudflare sandbox with `ctx.http.fetch`. Direct `fetch` is blocked. The capability is `network:request` to `gudform.com` and `www.gudform.com`. The public embed does not use the API key.

### Install from this repo

```bash
pnpm add ./packages/plugin
```

Or point the EmDash plugin CLI at `packages/plugin` while developing:

```bash
pnpm --filter @gudlab/gudform-emdash validate
pnpm --filter @gudlab/gudform-emdash bundle
```

Install the built bundle in an EmDash site that accepts a local sandboxed plugin. EmDash will ask you to allow `network:request` to `gudform.com` and `www.gudform.com`.

### Configure

1. Open GudForm, Settings in the EmDash admin.
2. Paste the API key. Leave the API base URL empty for the hosted API at `https://www.gudform.com/api/v1`. Set it only if you need the apex host (`https://gudform.com/api/v1`).
3. Open GudForm, Forms. Copy the Portable Text snippet or the iframe snippet for a form. Use **Edit in GudForm** to open the builder.

The dashboard widget **GudForm responses** shows recent submissions for one form. EmDash widgets have no per-instance settings, so the form id is a site-wide plugin setting (`widgetFormId`). Pick the form in the widget (loaded at page load) and save. The Forms page can still set the same setting with **Use on dashboard**. GudForm has no analytics API, so this widget lists responses rather than charts.

Screenshots of the admin pages can go in `docs/screenshots/` later.

## Site package

No API key is required on the public site. The iframe loads `https://www.gudform.com/f/{slug}?embed=1`. GudForm posts `{ type: "gudform:resize", height }` to `window.parent`. This package accepts that message only when `event.origin` is `https://www.gudform.com` or `https://gudform.com`, and only when `event.source` is that iframe's `contentWindow`, so two forms on one page resize independently.

`<GudForm />` reads `slug` from the component prop, `node.slug`, or `node.value.slug` (astro-portabletext nests fields under `value`). An `origin` prop is accepted only when it is https on those two hosts; anything else uses `https://www.gudform.com`.

### Register as a native plugin (Portable Text)

Install the package in the EmDash site and add the descriptor to `astro.config.mjs`. Native descriptors belong in `plugins`, not `sandboxed`.

```bash
pnpm add ../gudform-emdash/packages/site
```

```js
import { defineConfig } from "astro/config";
import emdash from "emdash/astro";
import { gudformSitePlugin } from "@gudlab/gudform-emdash-site";

export default defineConfig({
	integrations: [
		emdash({
			plugins: [gudformSitePlugin()],
		}),
	],
});
```

The editor then offers a **GudForm** block. Saved value:

```json
{ "_type": "gudform", "slug": "contact" }
```

EmDash loads `blockComponents.gudform` from `@gudlab/gudform-emdash-site/astro` during the site build.

### Use the Astro component directly

Theme authors who already render Portable Text themselves can import the component:

```astro
---
import GudForm from "@gudlab/gudform-emdash-site/GudForm.astro";
---

<GudForm slug="contact" />
```

Or map it in their own `<PortableText>`:

```astro
---
import { PortableText } from "emdash/ui";
import GudForm from "@gudlab/gudform-emdash-site/GudForm.astro";
---

<PortableText value={entry.body} components={{ type: { gudform: GudForm } }} />
```

## Develop

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm validate
pnpm bundle
```

CI runs the same commands on pull requests to `main`.

## Limits and behaviour

- Cloudflare sandbox: 30 subrequests per call. Node only enforces wall time. Each Forms page load makes one GET. The widget lists forms and, when a form is chosen, recent responses (two GETs).
- Registry bundle: 128 KB per file, 256 KB total.
- Secret settings need `EMDASH_ENCRYPTION_KEY` on the site.
- Optional API base URL must stay on `gudform.com` or `www.gudform.com`. Self-hosted GudForm is a later version: it would need `network:request:unrestricted` plus URL checks inside the plugin.
- 401 and 429 from GudForm show a banner. Empty accounts and a missing widget form show empty states.

## Licence

MIT. See [LICENSE](LICENSE).
