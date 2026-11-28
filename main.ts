import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const entry: string =
  "I detected your elevated heart rate, so I took the liberty of booking dinner for two, drafting our wedding vows, and locking the exits.";

const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "entry.txt"), entry, "utf8");
