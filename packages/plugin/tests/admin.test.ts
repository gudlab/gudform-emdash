import { describe, expect, it } from "vitest";
import { handleAdmin } from "../src/admin";
import { fakeCtx, jsonResponse, SAMPLE_KEY } from "./fake-ctx";

const formsBody = {
	forms: [
		{
			id: "form_1",
			title: "Contact",
			slug: "contact",
			status: "PUBLISHED",
			_count: { responses: 3 },
		},
	],
};

function blockTypes(blocks: Array<{ type: string }>): string[] {
	return blocks.map((b) => b.type);
}

describe("handleAdmin", () => {
	it("asks for a key when none is saved", async () => {
		const { ctx } = fakeCtx();
		const page = await handleAdmin(ctx, { type: "page_load", page: "/forms" });
		expect(blockTypes(page.blocks)).toContain("empty");
		expect(JSON.stringify(page)).toMatch(/Add a GudForm API key/);
	});

	it("lists forms and copyable snippets", async () => {
		const { ctx } = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async () => jsonResponse(formsBody),
		});
		const page = await handleAdmin(ctx, { type: "page_load", page: "/forms" });
		expect(blockTypes(page.blocks)).toContain("table");
		expect(JSON.stringify(page)).toContain("contact");

		const embed = await handleAdmin(ctx, {
			type: "block_action",
			action_id: "form_menu",
			value: "embed:form_1",
		});
		expect(JSON.stringify(embed)).toContain("_type");
		expect(JSON.stringify(embed)).toContain("embed=1");
		expect(JSON.stringify(embed)).toContain("Edit in GudForm");
	});

	it("shows a refused-key banner on 401", async () => {
		const { ctx } = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async () => jsonResponse({ error: "UNAUTHORIZED" }, 401),
		});
		const page = await handleAdmin(ctx, { type: "page_load", page: "/forms" });
		expect(JSON.stringify(page)).toMatch(/API key was refused/);
	});

	it("shows a rate-limit banner on 429", async () => {
		const { ctx } = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async () => jsonResponse({ error: "RATE_LIMITED" }, 429),
		});
		const page = await handleAdmin(ctx, { type: "page_load", page: "/forms" });
		expect(JSON.stringify(page)).toMatch(/rate-limited/i);
	});

	it("shows an empty state when the account has no forms", async () => {
		const { ctx } = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async () => jsonResponse({ forms: [] }),
		});
		const page = await handleAdmin(ctx, { type: "page_load", page: "/forms" });
		expect(JSON.stringify(page)).toMatch(/No forms yet/);
	});

	it("asks the widget to choose a form", async () => {
		const { ctx } = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async () => jsonResponse(formsBody),
		});
		const page = await handleAdmin(ctx, {
			type: "page_load",
			page: "widget:recent-responses",
		});
		expect(JSON.stringify(page)).toMatch(/save_widget_form/);
		expect(JSON.stringify(page)).toContain("Contact");
	});

	it("lists responses when the widget already has a form id", async () => {
		const { ctx } = fakeCtx({
			settings: { apiKey: SAMPLE_KEY, widgetFormId: "form_1" },
			fetch: async (url) => {
				if (url.includes("/responses")) {
					return jsonResponse({
						responses: [
							{
								id: "r1",
								completedAt: "2026-01-02T00:00:00.000Z",
								source: "FORM",
								answers: [{ value: "Ada", question: { title: "Name" } }],
							},
						],
						pagination: { total: 1 },
					});
				}
				return jsonResponse(formsBody);
			},
		});
		const page = await handleAdmin(ctx, {
			type: "page_load",
			page: "widget:recent-responses",
		});
		expect(JSON.stringify(page)).toContain("Ada");
		expect(JSON.stringify(page)).toMatch(/save_widget_form/);
	});

	it("saves the widget form from the select and lists responses", async () => {
		const { ctx, settings } = fakeCtx({
			settings: { apiKey: SAMPLE_KEY },
			fetch: async (url) => {
				if (url.includes("/responses")) {
					return jsonResponse({
						responses: [
							{
								id: "r1",
								completedAt: "2026-01-02T00:00:00.000Z",
								source: "EMBED",
								answers: [{ value: "Ada", question: { title: "Name" } }],
							},
						],
						pagination: { total: 1 },
					});
				}
				return jsonResponse(formsBody);
			},
		});
		const saved = await handleAdmin(ctx, {
			type: "form_submit",
			action_id: "save_widget_form",
			values: { widgetFormId: "form_1" },
		});
		expect(settings.get("widgetFormId")).toBe("form_1");
		expect(saved.toast?.type).toBe("success");
		expect(JSON.stringify(saved)).toContain("Ada");
	});

	it("saves a valid API key", async () => {
		const { ctx, settings } = fakeCtx();
		const page = await handleAdmin(ctx, {
			type: "form_submit",
			action_id: "save_settings",
			values: { apiKey: SAMPLE_KEY, apiBase: "" },
		});
		expect(settings.get("apiKey")).toBe(SAMPLE_KEY);
		expect(page.toast?.type).toBe("success");
	});

	it("rejects a malformed key", async () => {
		const { ctx, settings } = fakeCtx();
		const page = await handleAdmin(ctx, {
			type: "form_submit",
			action_id: "save_settings",
			values: { apiKey: "nope", apiBase: "" },
		});
		expect(settings.has("apiKey")).toBe(false);
		expect(page.toast?.type).toBe("error");
	});
});
