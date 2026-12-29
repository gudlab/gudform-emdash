/**
 * Run an emdash-plugin subcommand after temporarily adding a dummy publisher.
 *
 * CLI 0.13.9 still requires `publisher` in Zod, while the same CLI documents
 * that the first `emdash-plugin publish` writes the signed-in DID. The
 * committed manifest omits the field so a handle like gudlab.bsky.social is
 * not pinned before that publish.
 */

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PLACEHOLDER_DID = "did:plc:validateonlyplaceholder00";

const pluginDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(pluginDir, "emdash-plugin.jsonc");
const args = process.argv.slice(2);
if (args.length === 0) {
	console.error("Usage: node scripts/with-publisher.mjs <validate|build|bundle> [...args]");
	process.exit(2);
}

const original = readFileSync(manifestPath, "utf8");
const hasPublisher = /"publisher"\s*:/.test(original);

function restore() {
	if (!hasPublisher) writeFileSync(manifestPath, original);
}

if (!hasPublisher) {
	if (!/"slug"\s*:/.test(original)) {
		console.error("Manifest has no slug; cannot stub publisher.");
		process.exit(1);
	}
	const patched = original.replace(
		/("slug"\s*:\s*"[^"]*"\s*,)/,
		`$1\n\t"publisher": "${PLACEHOLDER_DID}",`,
	);
	writeFileSync(manifestPath, patched);
	process.on("exit", restore);
	process.on("SIGINT", () => {
		restore();
		process.exit(130);
	});
	process.on("SIGTERM", () => {
		restore();
		process.exit(143);
	});
}

try {
	const result = spawnSync("emdash-plugin", args, {
		cwd: pluginDir,
		stdio: "inherit",
	});
	restore();
	process.exit(result.status ?? 1);
} catch (err) {
	restore();
	throw err;
}
