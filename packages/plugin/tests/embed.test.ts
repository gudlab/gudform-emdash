import { describe, expect, it } from "vitest";
import {
	DEFAULT_API_BASE,
	embedFormUrl,
	iframeSnippet,
	isFormSlug,
	normalizeApiBase,
	portableTextSnippet,
	publicFormUrl,
} from "../src/embed";

describe("normalizeApiBase", () => {
	it("defaults empty to the hosted www API", () => {
		expect(normalizeApiBase("")).toBe("https://www.gudform.com/api/v1");
		expect(normalizeApiBase(null)).toBe(DEFAULT_API_BASE);
	});

	it("accepts gudform.com and www, and appends /api/v1", () => {
		expect(normalizeApiBase("https://gudform.com")).toBe("https://gudform.com/api/v1");
		expect(normalizeApiBase("https://www.gudform.com/api/v1")).toBe(
			"https://www.gudform.com/api/v1",
		);
	});

	it("rejects http, credentials, and other hosts", () => {
		expect(normalizeApiBase("http://gudform.com")).toBeNull();
		expect(normalizeApiBase("https://user:pass@gudform.com")).toBeNull();
		expect(normalizeApiBase("https://evil.example/api/v1")).toBeNull();
		expect(normalizeApiBase("not a url")).toBeNull();
	});
});

describe("embed URLs", () => {
	it("builds public and embed URLs", () => {
		expect(publicFormUrl("contact")).toBe("https://www.gudform.com/f/contact");
		expect(embedFormUrl("contact")).toBe("https://www.gudform.com/f/contact?embed=1");
	});

	it("builds copyable snippets", () => {
		expect(portableTextSnippet("contact")).toBe('{ "_type": "gudform", "slug": "contact" }');
		expect(iframeSnippet("contact")).toContain("https://www.gudform.com/f/contact?embed=1");
	});
});

describe("isFormSlug", () => {
	it("accepts short alphanumerics with hyphens and underscores", () => {
		expect(isFormSlug("contact")).toBe(true);
		expect(isFormSlug("a")).toBe(true);
		expect(isFormSlug("waitlist-2026")).toBe(true);
	});

	it("rejects empty, spaced, and overlong values", () => {
		expect(isFormSlug("")).toBe(false);
		expect(isFormSlug("has space")).toBe(false);
		expect(isFormSlug("x".repeat(65))).toBe(false);
	});
});
