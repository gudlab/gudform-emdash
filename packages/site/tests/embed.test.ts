import { describe, expect, it } from "vitest";
import { embedFormUrl, isFormSlug, isTrustedEmbedOrigin, publicFormUrl } from "../src/embed";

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
