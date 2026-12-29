/**
 * Block Kit admin: Forms, Settings, and the recent-responses widget.
 *
 * EmDash posts page_load, block_action and form_submit to the private
 * admin route. No browser code ships with this plugin.
 *
 * Each interaction is one sandboxed call. Cloudflare caps plugins at 30
 * subrequests; Node only enforces wall time. Forms make one GudForm HTTP
 * call. The widget lists forms and, when one is chosen, recent responses.
 */

import type { Block, BlockResponse, FormField } from "@emdash-cms/blocks/server";
import type { PluginContext } from "emdash/plugin";
import {
	errorBanner,
	GudFormApiError,
	type GudFormListItem,
	listForms,
	listRecentResponses,
} from "./api";
import {
	apiKeysUrl,
	builderUrl,
	DEFAULT_API_BASE,
	dashboardOriginFromApiBase,
	embedFormUrl,
	iframeSnippet,
	normalizeApiBase,
	portableTextSnippet,
	publicFormUrl,
	publicOriginFromApiBase,
	responsesUrl,
} from "./embed";
import {
	configFrom,
	isGudFormApiKey,
	loadConfig,
	loadSettingsMap,
	type PluginConfig,
} from "./settings";

export const RECENT_RESPONSES_WIDGET = "recent-responses";

export async function handleAdmin(ctx: PluginContext, input: unknown): Promise<BlockResponse> {
	const interaction = asObject(input);
	const type = asString(interaction.type);

	if (type === "page_load") {
		const page = asString(interaction.page) ?? "/forms";
		const config = await loadConfig(ctx);
		if (page === "/settings") return renderSettings(ctx, config);
		if (page === `widget:${RECENT_RESPONSES_WIDGET}`) return renderWidget(ctx, config);
		if (page.startsWith("/forms/")) {
			const formId = page.slice("/forms/".length);
			return renderEmbed(ctx, config, formId);
		}
		return renderForms(ctx, config);
	}

	if (type === "block_action") {
		const actionId = asString(interaction.action_id) ?? "";
		const value = asString(interaction.value);
		const config = await loadConfig(ctx);
		if (actionId === "form_menu" && value) {
			const sep = value.indexOf(":");
			const kind = sep >= 0 ? value.slice(0, sep) : "";
			const formId = sep >= 0 ? value.slice(sep + 1) : "";
			if (kind === "embed" && formId) return renderEmbed(ctx, config, formId);
			if (kind === "widget" && formId) return setWidgetForm(ctx, config, formId);
		}
		if (actionId === "open_embed" && value) return renderEmbed(ctx, config, value);
		if (actionId === "back_to_forms") return renderForms(ctx, config);
		if (actionId === "set_widget_form" && value) return setWidgetForm(ctx, config, value);
		if (actionId === "clear_widget_form") return clearWidgetForm(ctx, config);
		if (actionId === "clear_api_key") return clearApiKey(ctx);
		return renderForms(ctx, config);
	}

	if (type === "form_submit") {
		const values = asObject(interaction.values);
		const actionId = asString(interaction.action_id);
		if (actionId === "save_settings") return saveSettings(ctx, values);
		if (actionId === "save_widget_form") return saveWidgetForm(ctx, values);
	}

	return { blocks: [] };
}

function asObject(value: unknown): Record<string, unknown> {
	return value !== null && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: {};
}

function asString(value: unknown): string | null {
	return typeof value === "string" && value.length > 0 ? value : null;
}

function missingKeyBlocks(): Block[] {
	return [
		{
			type: "empty",
			title: "Add a GudForm API key",
			description:
				"Create a key under Dashboard, Settings, API keys on gudform.com. Keys start with ff_ and are shown once. Paste it on the Settings page.",
			actions: [
				{
					type: "link",
					label: "Open GudForm API keys",
					target: { kind: "external", url: apiKeysUrl() },
					appearance: "primary",
				},
				{
					type: "link",
					label: "Open Settings",
					target: { kind: "plugin-page", path: "/settings" },
				},
			],
		},
	];
}

function apiErrorBlocks(err: unknown): Block[] {
	const banner = errorBanner(err);
	return [
		{
			type: "banner",
			variant: "error",
			title: banner.title,
			description: banner.description,
		},
		{
			type: "actions",
			elements: [
				{
					type: "link",
					label: "Open Settings",
					target: { kind: "plugin-page", path: "/settings" },
				},
			],
		},
	];
}

async function loadFormList(
	ctx: PluginContext,
	config: PluginConfig,
): Promise<{ forms: GudFormListItem[]; error: unknown | null }> {
	if (!config.apiKey) return { forms: [], error: null };
	try {
		return { forms: await listForms(ctx, config), error: null };
	} catch (err) {
		return { forms: [], error: err };
	}
}

export async function renderForms(
	ctx: PluginContext,
	config: PluginConfig,
): Promise<BlockResponse> {
	if (!config.apiKey) {
		return { blocks: [{ type: "header", text: "GudForm" }, ...missingKeyBlocks()] };
	}

	const { forms, error } = await loadFormList(ctx, config);
	if (error) {
		return { blocks: [{ type: "header", text: "GudForm" }, ...apiErrorBlocks(error)] };
	}

	const origin = publicOriginFromApiBase(config.apiBase);
	const blocks: Block[] = [
		{ type: "header", text: "GudForm" },
		{
			type: "context",
			text: "Forms are built and stored on gudform.com. Edit a form there; this page only lists them and shows embed snippets. The public site still needs the companion package to render the iframe.",
		},
	];

	if (forms.length === 0) {
		blocks.push({
			type: "empty",
			title: "No forms yet",
			description: "Create a form on gudform.com, then open this page again.",
			actions: [
				{
					type: "link",
					label: "Open GudForm",
					target: { kind: "external", url: `${origin}/dashboard` },
					appearance: "primary",
				},
			],
		});
		return { blocks };
	}

	blocks.push({
		type: "table",
		page_action_id: "forms_page",
		empty_text: "No forms yet",
		columns: [
			{ key: "title", label: "Title" },
			{ key: "status", label: "Status", format: "badge" },
			{ key: "slug", label: "Slug", format: "code" },
			{ key: "responses", label: "Responses", format: "number" },
			{ key: "action", label: "", format: "element" },
		],
		rows: forms.map((form) => ({
			title: form.title,
			status: form.status.toLowerCase(),
			slug: form.slug,
			responses: form.responseCount,
			action: {
				type: "menu",
				action_id: "form_menu",
				label: "Actions",
				items: [
					{ label: "Embed snippet", value: `embed:${form.id}` },
					{ label: "Use on dashboard", value: `widget:${form.id}` },
				],
			},
		})),
	});

	return { blocks };
}

async function renderEmbed(
	ctx: PluginContext,
	config: PluginConfig,
	formId: string,
): Promise<BlockResponse> {
	if (!config.apiKey) {
		return { blocks: [{ type: "header", text: "Embed" }, ...missingKeyBlocks()] };
	}
	const { forms, error } = await loadFormList(ctx, config);
	if (error) {
		return { blocks: [{ type: "header", text: "Embed" }, ...apiErrorBlocks(error)] };
	}
	const form = forms.find((f) => f.id === formId);
	if (!form) {
		return {
			blocks: [{ type: "banner", variant: "error", title: "Form not found" }, backToForms()],
		};
	}

	const origin = publicOriginFromApiBase(config.apiBase);
	const dashOrigin = dashboardOriginFromApiBase(config.apiBase);
	const isWidget = config.widgetFormId === form.id;

	return {
		blocks: [
			{ type: "header", text: form.title },
			{
				type: "fields",
				fields: [
					{ label: "Status", value: form.status },
					{ label: "Slug", value: form.slug },
					{ label: "Responses", value: String(form.responseCount) },
					{ label: "Public URL", value: publicFormUrl(form.slug, origin) },
					{ label: "Embed URL", value: embedFormUrl(form.slug, origin) },
					{ label: "Portable Text type", value: "gudform" },
				],
			},
			{
				type: "section",
				text: "Portable Text block (needs @gudlab/gudform-emdash-site on the theme):",
			},
			{
				type: "code",
				language: "jsonc",
				code: portableTextSnippet(form.slug),
			},
			{
				type: "section",
				text: "Iframe snippet. The site package adds origin and source checks around the resize message; this raw snippet does not.",
			},
			{
				type: "code",
				language: "tsx",
				code: iframeSnippet(form.slug, origin),
			},
			{
				type: "actions",
				elements: [
					{
						type: "link",
						label: "Edit in GudForm",
						target: { kind: "external", url: builderUrl(form.id, dashOrigin) },
						appearance: "primary",
					},
					{
						type: "link",
						label: "View responses",
						target: { kind: "external", url: responsesUrl(form.id, dashOrigin) },
					},
					{
						type: "link",
						label: "Open public form",
						target: { kind: "external", url: publicFormUrl(form.slug, origin) },
					},
					{
						type: "button",
						action_id: isWidget ? "clear_widget_form" : "set_widget_form",
						label: isWidget ? "Remove from dashboard" : "Use on dashboard",
						value: form.id,
						style: "secondary",
					},
					{
						type: "button",
						action_id: "back_to_forms",
						label: "Back to forms",
						style: "secondary",
					},
				],
			},
		],
	};
}

function backToForms(): Block {
	return {
		type: "actions",
		elements: [{ type: "button", action_id: "back_to_forms", label: "Back to forms" }],
	};
}

async function setWidgetForm(
	ctx: PluginContext,
	config: PluginConfig,
	formId: string,
): Promise<BlockResponse> {
	await ctx.settings.set("widgetFormId", formId);
	const next = { ...config, widgetFormId: formId };
	return {
		...(await renderEmbed(ctx, next, formId)),
		toast: { message: "Dashboard widget will show this form", type: "success" },
	};
}

async function clearWidgetForm(ctx: PluginContext, config: PluginConfig): Promise<BlockResponse> {
	const formId = config.widgetFormId;
	await ctx.settings.delete("widgetFormId");
	const next = { ...config, widgetFormId: null };
	if (formId) {
		return {
			...(await renderEmbed(ctx, next, formId)),
			toast: { message: "Dashboard widget form cleared", type: "success" },
		};
	}
	return renderForms(ctx, next);
}

function widgetFormPicker(forms: GudFormListItem[], selectedId: string | null): Block {
	const known = selectedId && forms.some((f) => f.id === selectedId) ? selectedId : forms[0]?.id;
	return {
		type: "form",
		block_id: "widget_form",
		fields: [
			{
				type: "select",
				action_id: "widgetFormId",
				label: "Form",
				options: forms.map((f) => ({
					value: f.id,
					label: `${f.title} (${f.slug})`,
				})),
				initial_value: known ?? "",
			},
		],
		submit: { label: "Show", action_id: "save_widget_form" },
	};
}

export async function renderWidget(
	ctx: PluginContext,
	config: PluginConfig,
): Promise<BlockResponse> {
	if (!config.apiKey) {
		return {
			blocks: [
				{
					type: "empty",
					title: "Add a GudForm API key",
					description: "Paste a key on the GudForm Settings page to show recent responses.",
					actions: [
						{
							type: "link",
							label: "Open Settings",
							target: { kind: "plugin-page", path: "/settings" },
						},
					],
				},
			],
		};
	}

	const { forms, error } = await loadFormList(ctx, config);
	if (error) return { blocks: apiErrorBlocks(error) };
	if (forms.length === 0) {
		return {
			blocks: [
				{
					type: "empty",
					title: "No forms yet",
					description: "Create a form on gudform.com, then open this widget again.",
					actions: [
						{
							type: "link",
							label: "Open GudForm",
							target: {
								kind: "external",
								url: `${publicOriginFromApiBase(config.apiBase)}/dashboard`,
							},
							appearance: "primary",
						},
					],
				},
			],
		};
	}

	const picker = widgetFormPicker(forms, config.widgetFormId);
	if (!config.widgetFormId) {
		return {
			blocks: [
				picker,
				{
					type: "context",
					text: "Pick a form and Show. The choice is stored as a site-wide plugin setting.",
				},
			],
		};
	}

	const selected = forms.find((f) => f.id === config.widgetFormId);
	if (!selected) {
		return {
			blocks: [
				picker,
				{
					type: "empty",
					title: "Form missing",
					description:
						"The form chosen for this widget is gone, or this API key does not own it. Pick another form.",
				},
			],
		};
	}

	try {
		const page = await listRecentResponses(ctx, config, selected.id, 8);
		const origin = dashboardOriginFromApiBase(config.apiBase);
		return {
			blocks: [
				picker,
				{
					type: "table",
					page_action_id: "widget_responses_page",
					empty_text: "No responses yet",
					columns: [
						{ key: "when", label: "Submitted", format: "relative_time" },
						{ key: "source", label: "Source", format: "badge" },
						{ key: "preview", label: "Answers" },
					],
					rows: page.responses.map((r) => ({
						when: r.completedAt ?? "",
						source: (r.source ?? "FORM").toLowerCase(),
						preview: r.preview || "—",
					})),
				},
				{
					type: "context",
					text: page.total ? `${page.total} responses in total` : "No responses yet",
				},
				{
					type: "actions",
					elements: [
						{
							type: "link",
							label: "Open in GudForm",
							target: {
								kind: "external",
								url: responsesUrl(selected.id, origin),
							},
						},
						{
							type: "link",
							label: "All forms",
							target: { kind: "plugin-page", path: "/forms" },
						},
					],
				},
			],
		};
	} catch (err) {
		if (err instanceof GudFormApiError && err.code === "not_found") {
			return {
				blocks: [
					picker,
					{
						type: "empty",
						title: "Form missing",
						description:
							"The form chosen for this widget is gone, or this API key does not own it. Pick another form.",
					},
				],
			};
		}
		return { blocks: [picker, ...apiErrorBlocks(err)] };
	}
}

async function saveWidgetForm(
	ctx: PluginContext,
	values: Record<string, unknown>,
): Promise<BlockResponse> {
	const formId = typeof values.widgetFormId === "string" ? values.widgetFormId.trim() : "";
	if (!formId) await ctx.settings.delete("widgetFormId");
	else await ctx.settings.set("widgetFormId", formId);
	return {
		...(await renderWidget(ctx, await loadConfig(ctx))),
		toast: { message: "Dashboard widget form saved", type: "success" },
	};
}

export async function renderSettings(
	ctx: PluginContext,
	loaded?: PluginConfig,
): Promise<BlockResponse> {
	const config = loaded ?? (await loadConfig(ctx));
	const hasKey = Boolean(config.apiKey);
	const fields: FormField[] = [
		{
			type: "secret_input",
			action_id: "apiKey",
			label: "GudForm API key (ff_...)",
			has_value: hasKey,
		},
		{
			type: "text_input",
			action_id: "apiBase",
			label: "API base URL (leave empty for https://www.gudform.com/api/v1)",
			initial_value: config.apiBase === DEFAULT_API_BASE ? "" : config.apiBase,
			placeholder: "https://www.gudform.com/api/v1",
		},
	];

	const blocks: Block[] = [
		{ type: "header", text: "GudForm settings" },
		hasKey
			? { type: "banner", title: "API key is saved" }
			: {
					type: "banner",
					variant: "alert",
					title: "No API key",
					description:
						"The Forms page and dashboard widget call GudForm with this key. The public embed does not use it.",
				},
		{
			type: "section",
			text: `Create keys at ${apiKeysUrl()}. A key acts as the user who created it and has full read and write on that account. This plugin only lists forms and responses.`,
		},
		{
			type: "form",
			block_id: "settings",
			fields,
			submit: { label: "Save", action_id: "save_settings" },
		},
	];

	if (hasKey) {
		blocks.push({
			type: "actions",
			elements: [
				{
					type: "button",
					action_id: "clear_api_key",
					label: "Remove API key",
					style: "danger",
					confirm: {
						title: "Remove the API key?",
						text: "The Forms page and dashboard widget stop working until you save a new key.",
						confirm: "Remove",
						deny: "Cancel",
						style: "danger",
					},
				},
			],
		});
	}

	blocks.push({
		type: "context",
		text: "The API key is encrypted by EmDash and never sent back to the browser. The optional base URL must be https://gudform.com or https://www.gudform.com. Self-hosted installs are not reachable with the current host allowlist.",
	});

	return { blocks };
}

async function clearApiKey(ctx: PluginContext): Promise<BlockResponse> {
	await ctx.settings.delete("apiKey");
	return {
		...(await renderSettings(ctx)),
		toast: { message: "API key removed", type: "success" },
	};
}

export async function saveSettings(
	ctx: PluginContext,
	values: Record<string, unknown>,
): Promise<BlockResponse> {
	const errors: string[] = [];
	const writes: Array<[string, unknown]> = [];

	const apiKey = typeof values.apiKey === "string" ? values.apiKey.trim() : "";
	if (apiKey) {
		if (isGudFormApiKey(apiKey)) writes.push(["apiKey", apiKey]);
		else errors.push("The API key must be ff_ followed by 64 hex characters.");
	}

	const apiBaseRaw = typeof values.apiBase === "string" ? values.apiBase : "";
	const apiBase = normalizeApiBase(apiBaseRaw);
	if (apiBase) writes.push(["apiBase", apiBase]);
	else {
		errors.push("API base URL must be empty or an https URL on gudform.com or www.gudform.com.");
	}

	if (errors.length > 0) {
		const page = await renderSettings(ctx);
		return {
			blocks: [
				{ type: "banner", variant: "error", title: "Not saved", description: errors.join(" ") },
				...page.blocks,
			],
			toast: { message: "Settings not saved", type: "error" },
		};
	}

	const stored = await loadSettingsMap(ctx);
	const changed = writes.filter(([k, v]) => stored.get(k) !== v);
	try {
		for (const [k, v] of changed) {
			await ctx.settings.set(k, v);
			stored.set(k, v);
		}
	} catch (err) {
		const message = err instanceof Error ? err.message : "";
		ctx.log.error("Saving GudForm settings failed", { message });
		const page = await renderSettings(ctx);
		const description = message.includes("EMDASH_ENCRYPTION_KEY")
			? "EmDash needs EMDASH_ENCRYPTION_KEY set on the site to store the API key."
			: "Saving failed. Try again.";
		return {
			blocks: [
				{ type: "banner", variant: "error", title: "Not saved", description },
				...page.blocks,
			],
			toast: { message: "Settings not saved", type: "error" },
		};
	}

	return {
		...(await renderSettings(
			ctx,
			configFrom((key) => stored.get(key)),
		)),
		toast: { message: "Settings saved", type: "success" },
	};
}
