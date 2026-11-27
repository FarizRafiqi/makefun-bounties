import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const review: string =
  '1/5 stars: my 8:15 train died in a tunnel, my inbox had 84 "quick questions," and my 9am sync was 45 minutes of watching a grown adult lose a browser tab on screen-share.';

const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "entry.txt"), review, "utf8");
