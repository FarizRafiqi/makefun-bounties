import { mkdirSync, writeFileSync } from "node:fs";

const roast: string =
  "My agent turns a one-line fix into a 40-minute code review where I'm its unpaid intern.";

mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.txt", roast, "utf8");
