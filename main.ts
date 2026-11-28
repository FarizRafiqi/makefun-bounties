import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Final revision: The single sharpest, funniest, and truest word describing a boss
// across offices, kitchens, and warehouses: shows up, looks around fascinated, contributes nothing, leaves.
const word: string = "Tourist";

const outputDirectory = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outputDirectory, { recursive: true });
writeFileSync(join(outputDirectory, "entry.txt"), word, "utf8");

