import type { PluginContext } from "emdash/plugin";

export interface FakeFetchCall {
	url: string;
	init?: RequestInit;
}

export interface FakeCtxOptions {
	settings?: Record<string, unknown>;
	fetch?: (url: string, init?: RequestInit) => Promise<Response>;
	fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>;
}

export function jsonResponse(
	body: unknown,
	status = 200,
	headers?: Record<string, string>,
): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json", ...headers },
	});
}

export function fakeCtx(options: FakeCtxOptions = {}): {
	ctx: PluginContext;
	settings: Map<string, unknown>;
	calls: FakeFetchCall[];
} {
	const settings = new Map<string, unknown>(Object.entries(options.settings ?? {}));
	const calls: FakeFetchCall[] = [];
	const fetchFn = options.fetch ?? options.fetchImpl;

	const ctx = {
		plugin: { id: "gudform", version: "0.1.0", format: "sandboxed" },
		settings: {
			list: async () => [...settings.entries()].map(([key, value]) => ({ key, value })),
			get: async (key: string) => settings.get(key),
			set: async (key: string, value: unknown) => {
				settings.set(key, value);
			},
			delete: async (key: string) => {
				settings.delete(key);
			},
		},
		http: {
			fetch: async (url: string, init?: RequestInit) => {
				calls.push({ url, init });
				if (!fetchFn) throw new Error("No fetch implementation");
				return fetchFn(url, init);
			},
		},
		log: {
			info: () => undefined,
			warn: () => undefined,
			error: () => undefined,
			debug: () => undefined,
		},
	} as unknown as PluginContext;

	return { ctx, settings, calls };
}

export const SAMPLE_KEY = `ff_${"ab".repeat(32)}`;
