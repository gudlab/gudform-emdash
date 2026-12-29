/** Public form pages and the iframe embed live on www. */
export const DEFAULT_PUBLIC_ORIGIN = "https://www.gudform.com";
export const DEFAULT_API_BASE = "https://www.gudform.com/api/v1";

export const ALLOWED_API_HOSTS = ["gudform.com", "www.gudform.com"] as const;

export const TRUSTED_EMBED_ORIGINS = ["https://www.gudform.com", "https://gudform.com"] as const;

const SLUG_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export function isAllowedApiHost(hostname: string): boolean {
	return (ALLOWED_API_HOSTS as readonly string[]).includes(hostname.toLowerCase());
}

export function isFormSlug(value: string): boolean {
	return SLUG_PATTERN.test(value);
}

export function stripTrailingSlash(url: string): string {
	return url.replace(/\/+$/, "");
}

/**
 * Accepts an origin, an origin plus `/api/v1`, or empty (default).
 * Rejects anything whose host is not in ALLOWED_API_HOSTS.
 */
export function normalizeApiBase(value: string | null | undefined): string | null {
	const raw = (value ?? "").trim();
	if (raw === "") return DEFAULT_API_BASE;
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return null;
	}
	if (url.protocol !== "https:") return null;
	if (url.username || url.password) return null;
	if (!isAllowedApiHost(url.hostname)) return null;
	let path = url.pathname.replace(/\/+$/, "");
	if (path === "" || path === "/") path = "/api/v1";
	else if (!path.endsWith("/api/v1")) path = `${path}/api/v1`;
	return `https://${url.hostname}${path}`;
}

export function publicOriginFromApiBase(apiBase: string): string {
	try {
		const host = new URL(apiBase).hostname.toLowerCase();
		if (host === "gudform.com" || host === "www.gudform.com") return DEFAULT_PUBLIC_ORIGIN;
		return `https://${host}`;
	} catch {
		return DEFAULT_PUBLIC_ORIGIN;
	}
}

export function dashboardOriginFromApiBase(apiBase: string): string {
	return publicOriginFromApiBase(apiBase);
}

export function publicFormUrl(slug: string, publicOrigin = DEFAULT_PUBLIC_ORIGIN): string {
	return `${stripTrailingSlash(publicOrigin)}/f/${encodeURIComponent(slug)}`;
}

export function embedFormUrl(slug: string, publicOrigin = DEFAULT_PUBLIC_ORIGIN): string {
	return `${publicFormUrl(slug, publicOrigin)}?embed=1`;
}

export function builderUrl(formId: string, publicOrigin = DEFAULT_PUBLIC_ORIGIN): string {
	return `${stripTrailingSlash(publicOrigin)}/dashboard/forms/${encodeURIComponent(formId)}/builder`;
}

export function responsesUrl(formId: string, publicOrigin = DEFAULT_PUBLIC_ORIGIN): string {
	return `${stripTrailingSlash(publicOrigin)}/dashboard/forms/${encodeURIComponent(formId)}/responses`;
}

export function apiKeysUrl(publicOrigin = DEFAULT_PUBLIC_ORIGIN): string {
	return `${stripTrailingSlash(publicOrigin)}/dashboard/settings/api-keys`;
}

export function portableTextSnippet(slug: string): string {
	return `{ "_type": "gudform", "slug": ${JSON.stringify(slug)} }`;
}

export function iframeSnippet(slug: string, publicOrigin = DEFAULT_PUBLIC_ORIGIN): string {
	const src = embedFormUrl(slug, publicOrigin);
	return `<iframe src="${src}" title="GudForm" width="100%" height="600" loading="lazy" style="border:none;border-radius:8px;max-width:100%;"></iframe>`;
}
