import type { PluginDescriptor } from "emdash";
import { definePlugin } from "emdash";
import { BLOCK_TYPE } from "./embed";

export const PLUGIN_ID = "gudform-site";
export const PLUGIN_VERSION = "0.1.0";

/**
 * Build-time descriptor. Register this in astro.config.mjs under `plugins`,
 * not `sandboxed`. The sandboxed registry plugin is a separate install.
 *
 * The iframe origin is not a plugin option (Astro components do not receive
 * those). Pass `origin` on `<GudForm />` or on the Portable Text node; only
 * https://www.gudform.com and https://gudform.com are accepted.
 */
export function gudformSitePlugin(): PluginDescriptor {
	return {
		id: PLUGIN_ID,
		version: PLUGIN_VERSION,
		format: "native",
		entrypoint: "@gudlab/gudform-emdash-site",
		componentsEntry: "@gudlab/gudform-emdash-site/astro",
	};
}

export function createPlugin() {
	return definePlugin({
		id: PLUGIN_ID,
		version: PLUGIN_VERSION,
		admin: {
			portableTextBlocks: [
				{
					type: BLOCK_TYPE,
					label: "GudForm",
					icon: "clipboard",
					description: "Embed a hosted form from gudform.com by its slug",
					category: "Embeds",
					fields: [
						{
							type: "text_input",
							action_id: "slug",
							label: "Form slug",
							placeholder: "contact",
						},
					],
				},
			],
		},
	});
}

export default createPlugin;

export type { GudFormNode } from "./embed";
export {
	BLOCK_TYPE,
	DEFAULT_PUBLIC_ORIGIN,
	embedFormUrl,
	isFormSlug,
	isTrustedEmbedOrigin,
	normalizePublicOrigin,
	publicFormUrl,
	resolveGudFormEmbed,
	TRUSTED_EMBED_ORIGINS,
} from "./embed";
export { bindGudFormEmbeds, bindGudFormIframe, heightFromResizeMessage } from "./resize";
