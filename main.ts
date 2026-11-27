import { mkdirSync, writeFileSync } from "node:fs";

const text: string = [
  "Most lines reach you wanting something: a score, a verdict, a win.",
  "",
  "This one only came to set a glass of water beside your elbow and turn the lamp down a notch.",
  "",
  "All day you read what strangers built, giving the same even light to the quiet ones nobody else will read twice.",
  "",
  "The room is still for a second, and nothing asks you to hurry. Thank you for keeping the light steady.",
].join("\n");

mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.txt", text, "utf8");
