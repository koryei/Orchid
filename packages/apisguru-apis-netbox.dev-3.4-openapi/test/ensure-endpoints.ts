import fs from "node:fs";
import path from "node:path";

export const SLUG = "apisguru-apis-netbox.dev-3.4-openapi";

export interface SpecOperation {
  readonly method: string;
  readonly path: string;
}

interface SpecDocument {
  paths?: Record<string, Record<string, unknown>>;
}

const METHOD_ORDER: ReadonlyArray<readonly [string, string]> = [
  ["get", "g"],
  ["post", "o"],
  ["put", "u"],
  ["patch", "p"],
  ["delete", "d"],
  ["head", "h"],
  ["options", "n"],
];

const LETTER_BY_METHOD: Readonly<Record<string, string>> = Object.fromEntries(METHOD_ORDER);

export function locateSpec(): string {
  const candidates = [
    path.resolve(process.cwd(), "specs", "valid", `${SLUG}.json`),
    path.resolve(import.meta.dir, "..", "..", "..", "specs", "valid", `${SLUG}.json`),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`OpenAPI spec not found for ${SLUG}`);
}

export function readSpec(specPath: string = locateSpec()): SpecDocument {
  return JSON.parse(fs.readFileSync(specPath, "utf8")) as SpecDocument;
}

export function specOperations(doc: SpecDocument): SpecOperation[] {
  const operations: SpecOperation[] = [];
  for (const [pathTemplate, item] of Object.entries(doc.paths ?? {})) {
    if (!item || typeof item !== "object") {
      continue;
    }
    for (const [method] of METHOD_ORDER) {
      if (item[method] && typeof item[method] === "object") {
        operations.push({ method: method.toUpperCase(), path: pathTemplate });
      }
    }
  }
  return operations;
}

export function renderEndpoints(operations: ReadonlyArray<SpecOperation>): string {
  const lettersByPath = new Map<string, string[]>();
  for (const operation of operations) {
    const letter = LETTER_BY_METHOD[operation.method.toLowerCase()] ?? "";
    if (letter.length === 0) {
      continue;
    }
    const letters = lettersByPath.get(operation.path) ?? [];
    if (!letters.includes(letter)) {
      letters.push(letter);
    }
    lettersByPath.set(operation.path, letters);
  }
  const paths = [...lettersByPath.keys()];
  const rows = paths.map((pathTemplate, index) => `${index}${(lettersByPath.get(pathTemplate) ?? []).join("")}`);
  return [
    "// Generated from the validated OpenAPI spec by test/ensure-endpoints.ts.",
    `export const PATHS: ReadonlyArray<string> = ${JSON.stringify(paths)};`,
    "",
    `export const ROWS: string = ${JSON.stringify(rows.join("\n"))};`,
    "",
  ].join("\n");
}

export function expectedEndpointsSource(specPath: string = locateSpec()): string {
  return renderEndpoints(specOperations(readSpec(specPath)));
}

export function endpointsFilePath(): string {
  return path.resolve(import.meta.dir, "..", "src", "endpoints.ts");
}

export function ensureEndpointsFile(): string {
  const source = expectedEndpointsSource();
  const target = endpointsFilePath();
  const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
  if (current !== source) {
    fs.writeFileSync(target, source);
  }
  return source;
}

ensureEndpointsFile();
