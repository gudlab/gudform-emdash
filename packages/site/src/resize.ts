import {
	DEFAULT_EMBED_HEIGHT,
	isTrustedEmbedOrigin,
	MAX_EMBED_HEIGHT,
	MIN_EMBED_HEIGHT,
} from "./embed";

export interface ResizeMessage {
	origin: string;
	source: unknown;
	data: unknown;
}

/**
 * Accept a GudForm resize postMessage only when:
 * - event.origin is https://www.gudform.com or https://gudform.com
 * - event.source is this iframe's contentWindow (so two forms on one page
 *   do not resize each other)
 * - data is { type: "gudform:resize", height: number }
 */
export function heightFromResizeMessage(
	event: ResizeMessage,
	expectedSource: unknown,
): number | null {
	if (event.source !== expectedSource) return null;
	if (!isTrustedEmbedOrigin(event.origin)) return null;
	if (!event.data || typeof event.data !== "object") return null;
	const data = event.data as { type?: unknown; height?: unknown };
	if (data.type !== "gudform:resize") return null;
	const height = typeof data.height === "number" ? data.height : Number(data.height);
	if (!Number.isFinite(height)) return null;
	const rounded = Math.round(height);
	if (rounded < MIN_EMBED_HEIGHT) return MIN_EMBED_HEIGHT;
	if (rounded > MAX_EMBED_HEIGHT) return MAX_EMBED_HEIGHT;
	return rounded;
}

export function bindGudFormIframe(iframe: HTMLIFrameElement): void {
	if (iframe.dataset.gudformBound === "1") return;
	iframe.dataset.gudformBound = "1";
	if (!iframe.style.height) iframe.style.height = `${DEFAULT_EMBED_HEIGHT}px`;

	const onMessage = (event: MessageEvent) => {
		const height = heightFromResizeMessage(event, iframe.contentWindow);
		if (height === null) return;
		iframe.style.height = `${height}px`;
	};
	window.addEventListener("message", onMessage);
}

export function bindGudFormEmbeds(root: ParentNode = document): void {
	const frames = root.querySelectorAll("iframe[data-gudform-embed]");
	for (const node of frames) {
		if (node instanceof HTMLIFrameElement) bindGudFormIframe(node);
	}
}
