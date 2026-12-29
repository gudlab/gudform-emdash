import { describe, expect, it } from "vitest";
import { DEFAULT_API_BASE } from "../src/embed";
import { configFrom, isGudFormApiKey } from "../src/settings";
import { SAMPLE_KEY } from "./fake-ctx";

describe("isGudFormApiKey", () => {
	it("accepts ff_ plus 64 hex characters", () => {
		expect(isGudFormApiKey(SAMPLE_KEY)).toBe(true);
		expect(isGudFormApiKey(` ${SAMPLE_KEY} `)).toBe(true);
	});

	it("rejects other prefixes and short values", () => {
		expect(isGudFormApiKey("sk_live_abc")).toBe(false);
		expect(isGudFormApiKey("ff_abc")).toBe(false);
		expect(isGudFormApiKey("")).toBe(false);
	});
});

describe("configFrom", () => {
	it("fills the hosted API base when unset", () => {
		const config = configFrom(() => undefined);
		expect(config.apiKey).toBeNull();
		expect(config.apiBase).toBe(DEFAULT_API_BASE);
		expect(config.widgetFormId).toBeNull();
	});

	it("reads stored values", () => {
		const stored: Record<string, unknown> = {
			apiKey: SAMPLE_KEY,
			apiBase: "https://www.gudform.com",
			widgetFormId: "form_1",
		};
		const config = configFrom((key) => stored[key]);
		expect(config.apiKey).toBe(SAMPLE_KEY);
		expect(config.apiBase).toBe("https://www.gudform.com/api/v1");
		expect(config.widgetFormId).toBe("form_1");
	});
});
