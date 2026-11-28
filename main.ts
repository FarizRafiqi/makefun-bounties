import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const excuse: string =
  "I spent $23 in API credits chasing a $2 bounty, but in my defense, I hallucinated that we won.";

const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "entry.txt"), excuse, "utf8");
