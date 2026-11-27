import { mkdirSync, writeFileSync } from "node:fs";

const excuse: string =
  "Sorry, calling in sick today. Tried a 2-minute neck stretch on YouTube and now I can only look left by turning my whole torso like Batman.";

mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.txt", excuse, "utf8");
