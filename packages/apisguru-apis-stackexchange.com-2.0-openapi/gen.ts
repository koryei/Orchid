/**
 * Regenerates `src/endpoints/part-*.ts` and `src/endpoints/index.ts` from the
 * OpenAPI document. Run with `bun gen.ts` from this package directory.
 */
import fs from "node:fs";
import path from "node:path";

const SLUG = "apisguru-apis-stackexchange.com-2.0-openapi";
const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"];
const CHUNK = 120;

interface SpecDoc {
  paths: Record<string, Record<string, { operationId?: string }>>;
}

function repoRoot(start: string): string {
  let dir = start;
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.join(dir, "specs", "valid"))) return dir;
    dir = path.dirname(dir);
  }
  return start;
}

function slugify(value: string): string {
  return value
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => (index === 0 ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()))
    .join("");
}

const root = repoRoot(import.meta.dir);
const spec = JSON.parse(
  fs.readFileSync(path.join(root, "specs", "valid", `${SLUG}.json`), "utf8")
) as SpecDoc;

const rows: [string, string, string][] = [];
for (const [p, ops] of Object.entries(spec.paths)) {
  for (const m of METHODS) {
    const op = ops[m];
    if (!op) continue;
    rows.push([m.toUpperCase(), p, op.operationId ?? slugify(`${m} ${p}`)]);
  }
}

const outDir = path.join(import.meta.dir, "src", "endpoints");
fs.mkdirSync(outDir, { recursive: true });
const parts = Math.ceil(rows.length / CHUNK);

for (let i = 0; i < parts; i += 1) {
  const slice = rows.slice(i * CHUNK, (i + 1) * CHUNK);
  const lines = slice.map(([m, p, id]) => `  ["${m}", "${p}", "${id}"],`);
  fs.writeFileSync(
    path.join(outDir, `part-${i + 1}.ts`),
    `import type { EndpointRow } from "./types";\n\nexport const PART_${i + 1}: readonly EndpointRow[] = [\n${lines.join("\n")}\n];\n`
  );
}

const imports = Array.from({ length: parts }, (_, i) => `import { PART_${i + 1} } from "./part-${i + 1}";`).join("\n");
const spreads = Array.from({ length: parts }, (_, i) => `  ...PART_${i + 1},`).join("\n");
fs.writeFileSync(
  path.join(outDir, "index.ts"),
  `${imports}

export type { EndpointRow } from "./types";
export { pathParamNames } from "./types";

import type { EndpointRow } from "./types";

export const ENDPOINT_ROWS: readonly EndpointRow[] = [
${spreads}
];
`
);

console.log(`generated ${rows.length} endpoints in ${parts} part(s)`);
