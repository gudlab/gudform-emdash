import { describe, expect, it } from "vitest";
import {
	DEFAULT_PUBLIC_ORIGIN,
	embedFormUrl,
	isFormSlug,
	isTrustedEmbedOrigin,
	normalizePublicOrigin,
	publicFormUrl,
	resolveGudFormEmbed,
} from "../src/embed";

describe("embed URLs", () => {
	it("adds embed=1 for the iframe src", () => {
		expect(publicFormUrl("waitlist")).toBe("https://www.gudform.com/f/waitlist");
		expect(embedFormUrl("waitlist")).toBe("https://www.gudform.com/f/waitlist?embed=1");
	});
});

describe("isFormSlug", () => {
	it("accepts hosted slugs and rejects junk", () => {
		expect(isFormSlug("contact")).toBe(true);
		expect(isFormSlug("../etc")).toBe(false);
		expect(isFormSlug("")).toBe(false);
	});
});

describe("isTrustedEmbedOrigin", () => {
	it("allows the two GudForm origins only", () => {
		expect(isTrustedEmbedOrigin("https://www.gudform.com")).toBe(true);
		expect(isTrustedEmbedOrigin("https://gudform.com")).toBe(true);
		expect(isTrustedEmbedOrigin("https://evil.example")).toBe(false);
		expect(isTrustedEmbedOrigin("http://www.gudform.com")).toBe(false);
	});
});

describe("normalizePublicOrigin", () => {
	it("defaults empty to www and accepts the two https hosts", () => {
		expect(normalizePublicOrigin("")).toBe(DEFAULT_PUBLIC_ORIGIN);
		expect(normalizePublicOrigin("https://gudform.com")).toBe("https://gudform.com");
		expect(normalizePublicOrigin("https://www.gudform.com/f/x")).toBe("https://www.gudform.com");
	});

	it("rejects http, credentials, and other hosts", () => {
		expect(normalizePublicOrigin("http://www.gudform.com")).toBeNull();
		expect(normalizePublicOrigin("https://user:pass@www.gudform.com")).toBeNull();
		expect(normalizePublicOrigin("https://evil.example")).toBeNull();
	});
});

describe("resolveGudFormEmbed", () => {
	it("reads slug from node.slug or node.value.slug", () => {
		expect(resolveGudFormEmbed({ node: { slug: "contact" } }).slug).toBe("contact");
		expect(resolveGudFormEmbed({ node: { value: { slug: "waitlist" } } }).slug).toBe("waitlist");
		expect(resolveGudFormEmbed({ slug: "direct", node: { slug: "other" } }).slug).toBe("direct");
	});

	it("falls back to www when origin is missing or untrusted", () => {
		expect(resolveGudFormEmbed({ slug: "contact" }).origin).toBe(DEFAULT_PUBLIC_ORIGIN);
		expect(resolveGudFormEmbed({ slug: "contact", origin: "https://evil.example" }).origin).toBe(
			DEFAULT_PUBLIC_ORIGIN,
		);
		expect(
			resolveGudFormEmbed({
				node: { slug: "contact", value: { origin: "https://gudform.com" } },
			}).origin,
		).toBe("https://gudform.com");
	});
});
