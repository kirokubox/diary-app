import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDir = path.join(projectRoot, ".test-build");
await fs.mkdir(outputDir, { recursive: true });

async function compile(sourcePath, outputName, replacements = []) {
  const source = await fs.readFile(path.join(projectRoot, sourcePath), "utf8");
  let output = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
  }).outputText;
  for (const [from, to] of replacements) output = output.replaceAll(from, to);
  await fs.writeFile(path.join(outputDir, outputName), output, "utf8");
}

await compile("src/dateUtils.ts", "dateUtils.mjs");
await compile("src/constants.ts", "constants.mjs");
await compile("src/lifeMetrics.ts", "lifeMetrics.mjs");
await compile("src/periodReviews.ts", "periodReviews.mjs", [["./dateUtils", "./dateUtils.mjs"]]);
await compile("src/storage.ts", "storage.mjs", [
  ["./constants", "./constants.mjs"],
  ["./lifeMetrics", "./lifeMetrics.mjs"],
]);
await compile("src/diaryHelpers.ts", "diaryHelpers.mjs", [
  ["./constants", "./constants.mjs"],
  ["./dateUtils", "./dateUtils.mjs"],
  ["./lifeMetrics", "./lifeMetrics.mjs"],
  ["./storage", "./storage.mjs"],
]);
await compile("src/markdown.ts", "markdown.mjs", [
  ["./dateUtils", "./dateUtils.mjs"],
  ["./periodReviews", "./periodReviews.mjs"],
  ["./summary", "./summary.mjs"],
]);
await compile("src/summary.ts", "summary.mjs", [["./dateUtils", "./dateUtils.mjs"]]);
await compile("tests/search.test.ts", "search.test.mjs", [["../src/summary", "./summary.mjs"]]);
await compile("src/journey.ts", "journey.mjs", [["./dateUtils", "./dateUtils.mjs"], ["./summary", "./summary.mjs"]]);
await compile("tests/journey.test.ts", "journey.test.mjs", [["../src/journey", "./journey.mjs"], ["../src/dateUtils", "./dateUtils.mjs"]]);
await compile("tests/lifeMetrics.test.ts", "lifeMetrics.test.mjs", [
  ["../src/dateUtils", "./dateUtils.mjs"],
  ["../src/diaryHelpers", "./diaryHelpers.mjs"],
  ["../src/lifeMetrics", "./lifeMetrics.mjs"],
  ["../src/markdown", "./markdown.mjs"],
  ["../src/periodReviews", "./periodReviews.mjs"],
  ["../src/summary", "./summary.mjs"],
]);
