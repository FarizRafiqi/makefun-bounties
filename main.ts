import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Final revision: Machine-perspective rating of human with concrete tokens, timestamp, and pizza payoff
const review: string =
  "2/5: Burned 180,000 tokens simulating a ruthless salary negotiation at 2:40 AM, then folded immediately when the recruiter offered pizza.";

const outputDirectory = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outputDirectory, { recursive: true });
writeFileSync(join(outputDirectory, "entry.txt"), review, "utf8");

