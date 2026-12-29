export const DEFAULT_PUBLIC_ORIGIN = "https://www.gudform.com";

export const TRUSTED_EMBED_HOSTS = ["www.gudform.com", "gudform.com"] as const;

export const TRUSTED_EMBED_ORIGINS = ["https://www.gudform.com", "https://gudform.com"] as const;

const SLUG_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function isFormSlug(value: string): boolean {
	return SLUG_PATTERN.test(value);
}

export function isTrustedEmbedOrigin(origin: string): boolean {
	return (TRUSTED_EMBED_ORIGINS as readonly string[]).includes(origin);
}

export function isTrustedEmbedHost(hostname: string): boolean {
	return (TRUSTED_EMBED_HOSTS as readonly string[]).includes(hostname.toLowerCase());
}

/**
 * Empty means the hosted www origin. Anything else must be https on
 * gudform.com or www.gudform.com, with no credentials.
 */
export function normalizePublicOrigin(value: string | null | undefined): string | null {
	const raw = (value ?? "").trim();
	if (raw === "") return DEFAULT_PUBLIC_ORIGIN;
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return null;
	}
	if (url.protocol !== "https:") return null;
	if (url.username || url.password) return null;
	if (!isTrustedEmbedHost(url.hostname)) return null;
	return `https://${url.hostname.toLowerCase()}`;
}

function firstString(...values: unknown[]): string {
	for (const value of values) {
		if (typeof value === "string" && value.trim().length > 0) return value.trim();
	}
	return "";
}

export interface GudFormNode {
	_type?: string;
	slug?: string;
	origin?: string;
	title?: string;
	value?: {
		slug?: string;
		origin?: string;
		title?: string;
	};
}

export function resolveGudFormEmbed(input: {
	slug?: string;
	origin?: string;
	title?: string;
	node?: GudFormNode | null;
}): { slug: string | null; origin: string; title: string } {
	const node = input.node;
	const slug = firstString(input.slug, node?.slug, node?.value?.slug);
	const originRaw = firstString(input.origin, node?.origin, node?.value?.origin);
	const origin = normalizePublicOrigin(originRaw) ?? DEFAULT_PUBLIC_ORIGIN;
	const title = firstString(input.title, node?.title, node?.value?.title) || "GudForm";
	return {
		slug: isFormSlug(slug) ? slug : null,
		origin,
		title,
	};
}

export function stripTrailingSlash(url: string): string {
	return url.replace(/\/+$/, "");
}

export function publicFormUrl(slug: string, publicOrigin = DEFAULT_PUBLIC_ORIGIN): string {
	return `${stripTrailingSlash(publicOrigin)}/f/${encodeURIComponent(slug)}`;
}

export function embedFormUrl(slug: string, publicOrigin = DEFAULT_PUBLIC_ORIGIN): string {
	return `${publicFormUrl(slug, publicOrigin)}?embed=1`;
}

export const BLOCK_TYPE = "gudform";

export const MIN_EMBED_HEIGHT = 320;
export const MAX_EMBED_HEIGHT = 8000;
export const DEFAULT_EMBED_HEIGHT = 600;
