import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const line: string =
  "Just heard from the vet, Daisy should wake up from euthanasia in about 20 minutes! Stopping to grab her favorite treats on the way.";

const outDir: string = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.txt"), line, "utf8");
