import { describe, expect, it } from "vitest";
import { heightFromResizeMessage } from "../src/resize";

const iframe = { contentWindow: { id: "this-frame" } };
const other = { contentWindow: { id: "other-frame" } };

function event(overrides: { origin?: string; source?: unknown; data?: unknown }): {
	origin: string;
	source: unknown;
	data: unknown;
} {
	return {
		origin: "https://www.gudform.com",
		source: iframe.contentWindow,
		data: { type: "gudform:resize", height: 720 },
		...overrides,
	};
}

describe("heightFromResizeMessage", () => {
	it("accepts a matching origin, source, and type", () => {
		expect(heightFromResizeMessage(event({}), iframe.contentWindow)).toBe(720);
		expect(
			heightFromResizeMessage(event({ origin: "https://gudform.com" }), iframe.contentWindow),
		).toBe(720);
	});

	it("rejects a foreign origin", () => {
		expect(
			heightFromResizeMessage(event({ origin: "https://evil.example" }), iframe.contentWindow),
		).toBeNull();
	});

	it("rejects a message from a different iframe", () => {
		expect(
			heightFromResizeMessage(event({ source: other.contentWindow }), iframe.contentWindow),
		).toBe(null);
	});

	it("rejects other message types and non-numeric heights", () => {
		expect(
			heightFromResizeMessage(
				event({ data: { type: "other", height: 720 } }),
				iframe.contentWindow,
			),
		).toBeNull();
		expect(
			heightFromResizeMessage(
				event({ data: { type: "gudform:resize", height: "tall" } }),
				iframe.contentWindow,
			),
		).toBeNull();
	});

	it("clamps height to the min and max", () => {
		expect(
			heightFromResizeMessage(
				event({ data: { type: "gudform:resize", height: 10 } }),
				iframe.contentWindow,
			),
		).toBe(320);
		expect(
			heightFromResizeMessage(
				event({ data: { type: "gudform:resize", height: 99999 } }),
				iframe.contentWindow,
			),
		).toBe(8000);
	});
});
