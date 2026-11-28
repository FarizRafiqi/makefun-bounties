import { existsSync, statSync, readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";

import { parseSnapshot, buildRadar, boardIssue, dataScript } from "./lib/model.ts";
import { buildDossier, PLAIN_NAME, type DossierCaps } from "./vendor/makefun-board.ts";

/**
 * CLI Options parsed from process arguments
 */
interface RadarCliOptions {
  inputTarget: string;
  outputTarget: string;
  showHelp: boolean;
}

/**
 * Print CLI usage guidelines
 */
function displayUsage(): void {
  console.log(`
Usage: node main.ts [options]

Options:
  --input <path>     Directory holding snapshot.json or file path (default: /input)
  --output <path>    Output directory for board, dashboard, screenshots, dossier (default: $MAKEFUN_OUTPUT_DIR or /output)
  -h, --help         Show this help message
`);
}

/**
 * Parse CLI flags for token-radar runner
 */
function extractCliOptions(args: string[]): RadarCliOptions {
  let inputTarget = "/input";
  let outputTarget = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  let showHelp = false;

  for (let idx = 0; idx < args.length; idx++) {
    const token = args[idx];
    if (token === "--help" || token === "-h") {
      showHelp = true;
    } else if (token === "--input") {
      const val = args[++idx];
      if (!val) throw new Error("Missing value for flag --input");
      inputTarget = val;
    } else if (token.startsWith("--input=")) {
      inputTarget = token.slice("--input=".length);
    } else if (token === "--output") {
      const val = args[++idx];
      if (!val) throw new Error("Missing value for flag --output");
      outputTarget = val;
    } else if (token.startsWith("--output=")) {
      outputTarget = token.slice("--output=".length);
    }
  }

  return { inputTarget, outputTarget, showHelp };
}

/**
 * Determine the exact snapshot file path from the input flag
 */
function locateSnapshotFile(targetPath: string): string {
  const fullPath = resolve(process.cwd(), targetPath);
  if (!existsSync(fullPath)) {
    throw new Error(`Input target does not exist: ${fullPath}`);
  }

  const stat = statSync(fullPath);
  if (stat.isDirectory()) {
    const defaultFile = join(fullPath, "snapshot.json");
    if (!existsSync(defaultFile)) {
      throw new Error(`Unable to find snapshot.json in directory: ${fullPath}`);
    }
    return defaultFile;
  }
  return fullPath;
}

/**
 * Recursively copy dashboard files, asserting naming constraints
 */
function syncDashboardDirectory(sourceDir: string, destDir: string): number {
  mkdirSync(destDir, { recursive: true });
  const entries = readdirSync(sourceDir, { withFileTypes: true });
  let copied = 0;

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const src = join(sourceDir, entry.name);
    const dst = join(destDir, entry.name);

    if (entry.isDirectory()) {
      copied += syncDashboardDirectory(src, dst);
    } else if (entry.isFile()) {
      if (!PLAIN_NAME.test(entry.name)) {
        throw new Error(`Invalid dashboard asset name: ${entry.name}`);
      }
      copyFileSync(src, dst);
      copied++;
    }
  }
  return copied;
}

/**
 * Copy screenshots and verify minimum count and naming
 */
function syncScreenshotDirectory(sourceDir: string, destDir: string): number {
  mkdirSync(destDir, { recursive: true });
  const entries = readdirSync(sourceDir, { withFileTypes: true });
  const validFiles = entries.filter((e) => e.isFile() && !e.name.startsWith("."));

  if (validFiles.length < 3) {
    throw new Error(`Requires at least 3 screenshots, found ${validFiles.length}`);
  }

  for (const file of validFiles) {
    if (!PLAIN_NAME.test(file.name)) {
      throw new Error(`Invalid screenshot filename: ${file.name}`);
    }
    copyFileSync(join(sourceDir, file.name), join(destDir, file.name));
  }
  return validFiles.length;
}

/**
 * Main orchestration entrypoint
 */
async function run(): Promise<void> {
  const t0 = performance.now();
  const options = extractCliOptions(process.argv.slice(2));

  if (options.showHelp) {
    displayUsage();
    return;
  }

  const rootDir = dirname(fileURLToPath(import.meta.url));
  const snapshotFile = locateSnapshotFile(options.inputTarget);
  const outDir = resolve(process.cwd(), options.outputTarget);

  console.log(`[TokenRadar] Reading snapshot from: ${snapshotFile}`);
  const rawJson = readFileSync(snapshotFile, "utf8");
  const snapshotData = parseSnapshot(rawJson);

  console.log(`[TokenRadar] Computing radar model and ranking...`);
  const { board, radar } = buildRadar(snapshotData);

  const validationIssue = boardIssue(board, snapshotData);
  if (validationIssue !== null) {
    throw new Error(`Board integrity check failed: ${validationIssue}`);
  }

  mkdirSync(outDir, { recursive: true });

  console.log(`[TokenRadar] Writing board.json (${board.length} rows)...`);
  const boardPayload = JSON.stringify({ rows: board }, null, 2);
  writeFileSync(join(outDir, "board.json"), boardPayload, "utf8");

  console.log(`[TokenRadar] Writing data.js...`);
  const jsPayload = dataScript(radar);
  writeFileSync(join(outDir, "data.js"), jsPayload, "utf8");

  console.log(`[TokenRadar] Copying dashboard assets...`);
  const dashCount = syncDashboardDirectory(join(rootDir, "dashboard"), join(outDir, "dashboard"));

  console.log(`[TokenRadar] Copying screenshots...`);
  const shotCount = syncScreenshotDirectory(join(rootDir, "screenshots"), join(outDir, "screenshots"));

  console.log(`[TokenRadar] Generating dossier package...`);
  const dossierCaps: DossierCaps = {
    text_max_bytes: 65536,
    screenshots: { max: 4, max_bytes: 524288 },
    dashboard: { max_files: 400, max_bytes: 4194304 },
  };

  const dossierBuffer = buildDossier(outDir, dossierCaps);
  writeFileSync(join(outDir, "dossier.json"), dossierBuffer);

  const durationMs = (performance.now() - t0).toFixed(1);
  console.log(`[TokenRadar] Successfully generated bundle at: ${outDir} (${durationMs}ms)`);
  console.log(`[TokenRadar] Summary: ${board.length} rows, ${dashCount} dashboard files, ${shotCount} screenshots.`);
}

run().catch((err) => {
  console.error(`[TokenRadar] Error:`, err instanceof Error ? err.message : err);
  process.exit(1);
});
