import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * "Allegedly" - 9 characters.
 * Captures the universal consumer experience: the router LEDs glow green,
 * the device shows full signal bars, and high-speed broadband was promised... allegedly.
 */
const word: string = "Allegedly";

const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "entry.txt"), word.trim(), "utf8");

