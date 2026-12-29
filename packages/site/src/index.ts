import type { PluginDescriptor } from "emdash";
import { definePlugin } from "emdash";
import { BLOCK_TYPE } from "./embed";

export const PLUGIN_ID = "gudform-site";
export const PLUGIN_VERSION = "0.1.0";

export interface GudFormSiteOptions {
	/** Public origin for the iframe. Default https://www.gudform.com. */
	origin?: string;
}

/**
 * Build-time descriptor. Register this in astro.config.mjs under `plugins`,
 * not `sandboxed`. The sandboxed registry plugin is a separate install.
 */
export function gudformSitePlugin(
	options: GudFormSiteOptions = {},
): PluginDescriptor<GudFormSiteOptions> {
	return {
		id: PLUGIN_ID,
		version: PLUGIN_VERSION,
		format: "native",
		entrypoint: "@gudlab/gudform-emdash-site",
		componentsEntry: "@gudlab/gudform-emdash-site/astro",
		options,
	};
}

export function createPlugin(_options: GudFormSiteOptions = {}) {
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

export {
	BLOCK_TYPE,
	DEFAULT_PUBLIC_ORIGIN,
	embedFormUrl,
	isFormSlug,
	isTrustedEmbedOrigin,
	publicFormUrl,
	TRUSTED_EMBED_ORIGINS,
} from "./embed";
export { bindGudFormEmbeds, bindGudFormIframe, heightFromResizeMessage } from "./resize";
