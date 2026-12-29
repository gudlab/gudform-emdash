import { describe, expect, it } from "vitest";
import {
	errorBanner,
	GudFormApiError,
	listForms,
	listRecentResponses,
	parseFormList,
	parseResponsePage,
} from "../src/api";
import { loadConfig } from "../src/settings";
import { fakeCtx, jsonResponse, SAMPLE_KEY } from "./fake-ctx";

const sampleForms = {
	forms: [
		{
			id: "form_1",
			title: "Contact",
			slug: "contact",
			status: "PUBLISHED",
			updatedAt: "2026-01-01T00:00:00.000Z",
			_count: { responses: 4 },
		},
		{ id: "skip-me", title: "No slug" },
	],
};

const sampleResponses = {
	responses: [
		{
			id: "r1",
			completedAt: "2026-01-02T00:00:00.000Z",
			source: "EMBED",
			answers: [
				{ value: "Ada", question: { title: "Name" } },
				{ value: "ada@example.com", question: { title: "Email" } },
			],
		},
	],
	pagination: { total: 12, page: 1, limit: 8, totalPages: 2 },
};

describe("parsers", () => {
	it("keeps forms that have id and slug", () => {
		expect(parseFormList(sampleForms)).toEqual([
			{
				id: "form_1",
				title: "Contact",
				slug: "contact",
				status: "PUBLISHED",
				updatedAt: "2026-01-01T00:00:00.000Z",
				responseCount: 4,
			},
		]);
	});

	it("builds a short answer preview", () => {
		const page = parseResponsePage(sampleResponses);
		expect(page.total).toBe(12);
		expect(page.responses[0]?.preview).toBe("Name: Ada · Email: ada@example.com");
	});
});

describe("gudformGet", () => {
	it("joins /forms onto the API base instead of replacing the path", async () => {
		const { ctx, calls } = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async () => jsonResponse(sampleForms),
		});
		const config = await loadConfig(ctx);
		await listForms(ctx, config);
		expect(calls[0]?.url).toBe("https://www.gudform.com/api/v1/forms");
		expect(calls[0]?.init?.headers).toMatchObject({
			Authorization: `Bearer ${SAMPLE_KEY}`,
		});
	});

	it("maps 401 and 429", async () => {
		const unauthorized = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async () => jsonResponse({ error: "UNAUTHORIZED" }, 401),
		});
		await expect(
			listForms(unauthorized.ctx, await loadConfig(unauthorized.ctx)),
		).rejects.toMatchObject({ code: "unauthorized", status: 401 });

		const limited = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async () => jsonResponse({ error: "RATE_LIMITED" }, 429, { "Retry-After": "20" }),
		});
		await expect(listForms(limited.ctx, await loadConfig(limited.ctx))).rejects.toMatchObject({
			code: "rate_limited",
			retryAfter: 20,
		});
	});

	it("lists recent responses under the cap of 100", async () => {
		const { ctx, calls } = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async () => jsonResponse(sampleResponses),
		});
		const page = await listRecentResponses(ctx, await loadConfig(ctx), "form_1", 8);
		expect(page.total).toBe(12);
		expect(calls[0]?.url).toBe(
			"https://www.gudform.com/api/v1/forms/form_1/responses?page=1&limit=8",
		);
	});
});

describe("errorBanner", () => {
	it("explains a refused key and a rate limit", () => {
		expect(errorBanner(new GudFormApiError("unauthorized", "nope")).title).toMatch(/refused/i);
		expect(errorBanner(new GudFormApiError("rate_limited", "slow", 429, 15)).description).toMatch(
			/15 seconds/,
		);
	});
});
