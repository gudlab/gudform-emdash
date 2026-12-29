import type { PluginContext } from "emdash/plugin";
import { isAllowedApiHost, stripTrailingSlash } from "./embed";
import type { PluginConfig } from "./settings";

export type GudFormErrorCode =
	"unauthorized" | "rate_limited" | "not_found" | "network" | "invalid";

export class GudFormApiError extends Error {
	readonly code: GudFormErrorCode;
	readonly status: number | undefined;
	readonly retryAfter: number | undefined;

	constructor(code: GudFormErrorCode, message: string, status?: number, retryAfter?: number) {
		super(message);
		this.name = "GudFormApiError";
		this.code = code;
		this.status = status;
		this.retryAfter = retryAfter;
	}
}

export interface GudFormListItem {
	id: string;
	title: string;
	slug: string;
	status: string;
	updatedAt: string | null;
	responseCount: number;
}

export interface GudFormAnswerPreview {
	questionTitle: string;
	value: string;
}

export interface GudFormResponseItem {
	id: string;
	completedAt: string | null;
	source: string | null;
	preview: string;
}

export interface GudFormResponsePage {
	responses: GudFormResponseItem[];
	total: number;
}

interface RawForm {
	id?: unknown;
	title?: unknown;
	slug?: unknown;
	status?: unknown;
	updatedAt?: unknown;
	_count?: { responses?: unknown };
}

interface RawAnswer {
	value?: unknown;
	question?: { title?: unknown };
}

interface RawResponse {
	id?: unknown;
	completedAt?: unknown;
	source?: unknown;
	answers?: unknown;
}

function header(headers: Headers, name: string): string | null {
	return headers.get(name) ?? headers.get(name.toLowerCase());
}

function parseRetryAfter(headers: Headers): number | undefined {
	const raw = header(headers, "Retry-After");
	if (!raw) return undefined;
	const seconds = Number(raw);
	return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

function asString(value: unknown): string | null {
	return typeof value === "string" && value.length > 0 ? value : null;
}

function asCount(value: unknown): number {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function parseFormList(body: unknown): GudFormListItem[] {
	if (!body || typeof body !== "object") return [];
	const forms = (body as { forms?: unknown }).forms;
	if (!Array.isArray(forms)) return [];
	const out: GudFormListItem[] = [];
	for (const item of forms) {
		if (!item || typeof item !== "object") continue;
		const form = item as RawForm;
		const id = asString(form.id);
		const slug = asString(form.slug);
		if (!id || !slug) continue;
		out.push({
			id,
			title: asString(form.title) ?? "Untitled form",
			slug,
			status: asString(form.status) ?? "DRAFT",
			updatedAt: asString(form.updatedAt),
			responseCount: asCount(form._count?.responses),
		});
	}
	return out;
}

function previewFromAnswers(answers: unknown): string {
	if (!Array.isArray(answers)) return "";
	const parts: string[] = [];
	for (const raw of answers) {
		if (!raw || typeof raw !== "object") continue;
		const a = raw as RawAnswer;
		const title = asString(a.question?.title);
		const value = asString(a.value);
		if (!title && !value) continue;
		const text = [title, value].filter(Boolean).join(": ");
		if (text) parts.push(text);
		if (parts.length >= 2) break;
	}
	const joined = parts.join(" · ");
	return joined.length > 120 ? `${joined.slice(0, 117)}...` : joined;
}

export function parseResponsePage(body: unknown): GudFormResponsePage {
	if (!body || typeof body !== "object") return { responses: [], total: 0 };
	const obj = body as { responses?: unknown; pagination?: { total?: unknown } };
	const rows = Array.isArray(obj.responses) ? obj.responses : [];
	const responses: GudFormResponseItem[] = [];
	for (const item of rows) {
		if (!item || typeof item !== "object") continue;
		const r = item as RawResponse;
		const id = asString(r.id);
		if (!id) continue;
		responses.push({
			id,
			completedAt: asString(r.completedAt),
			source: asString(r.source),
			preview: previewFromAnswers(r.answers),
		});
	}
	return { responses, total: asCount(obj.pagination?.total) };
}

async function readErrorMessage(res: Response): Promise<string> {
	try {
		const body: unknown = await res.json();
		if (body && typeof body === "object" && "error" in body) {
			const err = (body as { error: unknown }).error;
			if (typeof err === "string" && err.length > 0) return err;
		}
	} catch {
		// Non-JSON bodies (500s) fall through to the status text.
	}
	return res.statusText || `HTTP ${res.status}`;
}

export async function gudformGet(
	ctx: PluginContext,
	config: PluginConfig,
	path: string,
): Promise<unknown> {
	if (!ctx.http) {
		throw new GudFormApiError("network", "This plugin has no network access.");
	}
	if (!config.apiKey) {
		throw new GudFormApiError("unauthorized", "No API key is saved.");
	}
	let url: URL;
	try {
		const base = stripTrailingSlash(config.apiBase);
		const suffix = path.startsWith("/") ? path : `/${path}`;
		url = new URL(`${base}${suffix}`);
	} catch {
		throw new GudFormApiError("invalid", "The API base URL is not a valid URL.");
	}
	if (!isAllowedApiHost(url.hostname)) {
		throw new GudFormApiError(
			"invalid",
			`Requests to ${url.hostname} are not allowed. Use gudform.com or www.gudform.com.`,
		);
	}

	let res: Response;
	try {
		res = await ctx.http.fetch(url.toString(), {
			method: "GET",
			headers: {
				Authorization: `Bearer ${config.apiKey}`,
				Accept: "application/json",
			},
		});
	} catch (err) {
		const message = err instanceof Error ? err.message : "The GudForm request failed.";
		throw new GudFormApiError("network", message);
	}

	if (res.status === 401) {
		throw new GudFormApiError("unauthorized", "The API key was refused.", 401);
	}
	if (res.status === 429) {
		throw new GudFormApiError(
			"rate_limited",
			"GudForm rate-limited this key.",
			429,
			parseRetryAfter(res.headers),
		);
	}
	if (res.status === 404) {
		throw new GudFormApiError("not_found", await readErrorMessage(res), 404);
	}
	if (!res.ok) {
		throw new GudFormApiError("invalid", await readErrorMessage(res), res.status);
	}

	try {
		return await res.json();
	} catch {
		throw new GudFormApiError("invalid", "GudForm returned a body that is not JSON.");
	}
}

export async function listForms(
	ctx: PluginContext,
	config: PluginConfig,
): Promise<GudFormListItem[]> {
	return parseFormList(await gudformGet(ctx, config, "/forms"));
}

export async function listRecentResponses(
	ctx: PluginContext,
	config: PluginConfig,
	formId: string,
	limit = 8,
): Promise<GudFormResponsePage> {
	const capped = Math.min(Math.max(1, limit), 100);
	const path = `/forms/${encodeURIComponent(formId)}/responses?page=1&limit=${capped}`;
	return parseResponsePage(await gudformGet(ctx, config, path));
}

export function errorBanner(err: unknown): { title: string; description: string } {
	if (err instanceof GudFormApiError) {
		if (err.code === "unauthorized") {
			return {
				title: "The API key was refused",
				description:
					"Create a new key under Dashboard, Settings, API keys on gudform.com, then paste it on the Settings page. Keys are shown once.",
			};
		}
		if (err.code === "rate_limited") {
			const wait = err.retryAfter ? ` Wait about ${err.retryAfter} seconds.` : " Wait a minute.";
			return {
				title: "GudForm rate-limited this key",
				description: `Free plans allow 30 requests per minute.${wait} Open the page again after that.`,
			};
		}
		if (err.code === "not_found") {
			return {
				title: "Form not found",
				description: "That form is missing, or this API key does not own it.",
			};
		}
		return { title: "GudForm request failed", description: err.message };
	}
	return {
		title: "GudForm request failed",
		description: err instanceof Error ? err.message : "Unknown error",
	};
}
