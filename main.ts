import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Final revision: The most painfully honest, self-deprecating single word an ex would use.
// Not a partner, not a soulmate—an ongoing fixer-upper that ran out of budget.
const word: string = "Project";

const outputDirectory = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outputDirectory, { recursive: true });
writeFileSync(join(outputDirectory, "entry.txt"), word, "utf8");

