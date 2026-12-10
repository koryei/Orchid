// Regenerates src/endpoints.ts from the validated OpenAPI spec.
// Usage: node packages/apisguru-apis-netbox.dev-3.4-openapi/scripts/generate-endpoints.mjs [specPath]
import fs from "node:fs";
import path from "node:path";

const SLUG = "apisguru-apis-netbox.dev-3.4-openapi";
const pkgDir = path.resolve(import.meta.dirname, "..");
const specPath = process.argv[2] ?? path.resolve(pkgDir, "..", "..", "specs", "valid", `${SLUG}.json`);
const outPath = path.join(pkgDir, "src", "endpoints.ts");

const METHOD_ORDER = [
  ["get", "g"],
  ["post", "o"],
  ["put", "u"],
  ["patch", "p"],
  ["delete", "d"],
  ["head", "h"],
  ["options", "n"],
];

const doc = JSON.parse(fs.readFileSync(specPath, "utf8"));
const lettersByPath = new Map();
for (const [template, item] of Object.entries(doc.paths ?? {})) {
  if (!item || typeof item !== "object") continue;
  const letters = [];
  for (const [method, letter] of METHOD_ORDER) {
    if (item[method] && typeof item[method] === "object" && !letters.includes(letter)) letters.push(letter);
  }
  if (letters.length > 0) lettersByPath.set(template, letters);
}

const paths = [...lettersByPath.keys()];
const rows = paths.map((template, index) => `${index}${lettersByPath.get(template).join("")}`);
const source = [
  "// Generated from the validated OpenAPI spec by test/ensure-endpoints.ts.",
  `export const PATHS: ReadonlyArray<string> = ${JSON.stringify(paths)};`,
  "",
  `export const ROWS: string = ${JSON.stringify(rows.join("\n"))};`,
  "",
].join("\n");

fs.writeFileSync(outPath, source);
console.log(`wrote ${outPath} from ${specPath}: ${paths.length} paths`);
