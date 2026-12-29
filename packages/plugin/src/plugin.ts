/**
 * GudForm (sandboxed): runtime entry.
 *
 * Routes mount under /_emdash/api/plugins/gudform/. The only route is the
 * private Block Kit admin handler. Public form rendering lives in the
 * companion package @gudlab/gudform-emdash-site because a registry plugin
 * cannot ship HTML, scripts, or Portable Text components.
 *
 * Each admin interaction is one sandboxed call. Cloudflare caps plugins at
 * 30 subrequests; Node only enforces wall time. Forms make one GudForm HTTP
 * call. The widget lists forms and, when one is chosen, recent responses
 * (two calls). Use ctx.http.fetch; direct fetch is blocked.
 */

import type { SandboxedPlugin } from "emdash/plugin";
import { handleAdmin } from "./admin";

const plugin: SandboxedPlugin = {
	routes: {
		admin: {
			permission: "plugins:manage",
			handler: async (routeCtx, ctx) => handleAdmin(ctx, routeCtx.input),
		},
	},
};

export default plugin;
