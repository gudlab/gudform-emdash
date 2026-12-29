import type { PluginContext } from "emdash/plugin";
import { DEFAULT_API_BASE, normalizeApiBase } from "./embed";

/** GudForm keys are `ff_` plus 64 hex characters. */
const API_KEY_PATTERN = /^ff_[0-9a-f]{64}$/i;

export interface PluginConfig {
	apiKey: string | null;
	apiBase: string;
	widgetFormId: string | null;
}

export function isGudFormApiKey(value: string): boolean {
	return API_KEY_PATTERN.test(value.trim());
}

export async function loadSettingsMap(ctx: PluginContext): Promise<Map<string, unknown>> {
	const entries = await ctx.settings.list();
	return new Map(entries.map((e) => [e.key, e.value]));
}

export function configFrom(get: (key: string) => unknown): PluginConfig {
	const str = (key: string) => {
		const v = get(key);
		return typeof v === "string" && v.trim().length > 0 ? v.trim() : null;
	};
	const apiBase = normalizeApiBase(str("apiBase")) ?? DEFAULT_API_BASE;
	return {
		apiKey: str("apiKey"),
		apiBase,
		widgetFormId: str("widgetFormId"),
	};
}

export async function loadConfig(ctx: PluginContext): Promise<PluginConfig> {
	const values = await loadSettingsMap(ctx);
	return configFrom((key) => values.get(key));
}
