/**
 * Generates the endpoint table for this SDK from the validated OpenAPI spec.
 *
 * The spec is large, so the table is split over several small part files and
 * this script is re-run by the test suite to prove the table matches the spec.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";

export const SLUG = "apisguru-apis-magento.com-2.2.10-openapi";

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;
const KINDS = new Set(["path", "query", "header", "cookie"]);
const ROWS_PER_PART = 140;

const PKG_ROOT = path.resolve(import.meta.dir, "..");
const REPO_ROOT = path.resolve(PKG_ROOT, "..", "..");
export const SPEC_PATH = path.join(REPO_ROOT, "specs", "valid", `${SLUG}.json`);
const PARTS_DIR = path.join(PKG_ROOT, "src", "endpoints");

type Kind = "path" | "query" | "header" | "cookie";
type ValueType = "string" | "integer" | "number" | "boolean";
type Param = readonly [name: string, kind: Kind, type: ValueType, required: boolean];
type Row = readonly [method: string, path: string, operationId: string, params: readonly Param[], body: boolean];

function normalizeType(raw: unknown): ValueType {
  if (raw === "integer") return "integer";
  if (raw === "number") return "number";
  if (raw === "boolean") return "boolean";
  return "string";
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : undefined;
}

/** Extracts one row per (METHOD, path) operation, in spec order. */
export function extractRows(specPath: string = SPEC_PATH): Row[] {
  const doc = asRecord(JSON.parse(readFileSync(specPath, "utf8")));
  const paths = asRecord(doc?.paths) ?? {};
  const rows: Row[] = [];
  for (const [route, rawOps] of Object.entries(paths)) {
    const ops = asRecord(rawOps);
    if (!ops) continue;
    for (const method of METHODS) {
      const op = asRecord(ops[method]);
      if (!op) continue;
      const operationId = typeof op.operationId === "string" ? op.operationId : `${method}_${route}`;
      const params: Param[] = [];
      const seen = new Set<string>();
      for (const raw of Array.isArray(op.parameters) ? op.parameters : []) {
        const param = asRecord(raw);
        const name = typeof param?.name === "string" ? param.name : "";
        const location = typeof param?.in === "string" ? param.in : "query";
        if (!name || seen.has(`${location}:${name}`) || !KINDS.has(location)) continue;
        seen.add(`${location}:${name}`);
        const schema = asRecord(param?.schema) ?? {};
        const required = param?.required === true || location === "path";
        params.push([name, location as Kind, normalizeType(schema.type), required]);
      }
      rows.push([method.toUpperCase(), route, operationId, params, op.requestBody !== undefined]);
    }
  }
  return rows;
}

function renderParam(param: Param): string {
  return `["${param[0]}", "${param[1]}", "${param[2]}", ${param[3] ? "true" : "false"}]`;
}

function renderRow(row: Row): string {
  const params = row[3].map(renderParam).join(", ");
  return `  ["${row[0]}", "${row[1]}", "${row[2]}", [${params}], ${row[4] ? "true" : "false"}],`;
}

function renderPart(rows: readonly Row[]): string {
  return [
    'import type { EndpointRow } from "../client.js";',
    "",
    "export const PART_ROWS: readonly EndpointRow[] = [",
    ...rows.map(renderRow),
    "];",
    "",
  ].join("\n");
}

function renderIndex(partCount: number): string {
  const imports = Array.from(
    { length: partCount },
    (_, i) => `import { PART_ROWS as part${i + 1} } from "./part-${i + 1}.js";`
  );
  const parts = Array.from({ length: partCount }, (_, i) => `part${i + 1}`);
  return [
    "// Generated from the validated OpenAPI spec by test/gen-tables.ts.",
    'import type { EndpointRow } from "../client.js";',
    ...imports,
    "",
    "export const ENDPOINTS: readonly EndpointRow[] = [",
    ...parts.map((part) => `  ...${part},`),
    "];",
    "",
  ].join("\n");
}

function writeIfChanged(file: string, content: string): void {
  if (existsSync(file) && readFileSync(file, "utf8") === content) return;
  writeFileSync(file, content);
}

/** Writes every part file plus the barrel; returns the number of parts written. */
export function generate(specPath: string = SPEC_PATH): { rows: number; parts: number } {
  const rows = extractRows(specPath);
  mkdirSync(PARTS_DIR, { recursive: true });
  const partCount = Math.max(1, Math.ceil(rows.length / ROWS_PER_PART));
  for (let i = 0; i < partCount; i += 1) {
    const slice = rows.slice(i * ROWS_PER_PART, (i + 1) * ROWS_PER_PART);
    writeIfChanged(path.join(PARTS_DIR, `part-${i + 1}.ts`), renderPart(slice));
  }
  for (const entry of readdirSync(PARTS_DIR)) {
    const match = /^part-(\d+)\.ts$/.exec(entry);
    if (match && Number(match[1]) > partCount) unlinkSync(path.join(PARTS_DIR, entry));
  }
  writeIfChanged(path.join(PARTS_DIR, "index.ts"), renderIndex(partCount));
  return { rows: rows.length, parts: partCount };
}

if (import.meta.main) {
  const result = generate();
  console.log(JSON.stringify(result));
}
