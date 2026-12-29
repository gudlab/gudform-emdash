export const DEFAULT_PUBLIC_ORIGIN = "https://www.gudform.com";

export const TRUSTED_EMBED_ORIGINS = ["https://www.gudform.com", "https://gudform.com"] as const;

const SLUG_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function isFormSlug(value: string): boolean {
	return SLUG_PATTERN.test(value);
}

export function isTrustedEmbedOrigin(origin: string): boolean {
	return (TRUSTED_EMBED_ORIGINS as readonly string[]).includes(origin);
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
