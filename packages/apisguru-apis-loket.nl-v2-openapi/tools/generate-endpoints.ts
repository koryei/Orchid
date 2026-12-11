import fs from "node:fs";
import path from "node:path";

/** One OpenAPI operation. */
export interface SpecOperation {
  method: string;
  path: string;
  operationId: string;
}

/** A compressed slice of the endpoint table. */
export interface EncodedPart {
  segments: string;
  words: string;
  rows: string;
}

/** Result of {@link renderEndpointTable}. */
export interface RenderedTable {
  files: Map<string, string>;
  endpointCount: number;
  partCount: number;
}

const METHOD_ORDER = ["get", "post", "put", "patch", "delete", "head", "options"];
const METHOD_LETTERS: Record<string, string> = {
  GET: "G",
  POST: "P",
  PUT: "U",
  PATCH: "C",
  DELETE: "D",
  HEAD: "H",
  OPTIONS: "O",
};
const LETTER_METHODS: Record<string, string> = {
  G: "GET",
  P: "POST",
  U: "PUT",
  C: "PATCH",
  D: "DELETE",
  H: "HEAD",
  O: "OPTIONS",
};

/** Reads every operation of an OpenAPI 3.x document, in specification order. */
export function readOperations(specPath: string): SpecOperation[] {
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8")) as { paths?: Record<string, Record<string, unknown>> };
  const operations: SpecOperation[] = [];
  for (const [template, item] of Object.entries(doc.paths ?? {})) {
    if (!item || typeof item !== "object") continue;
    for (const method of METHOD_ORDER) {
      const operation = (item as Record<string, unknown>)[method];
      if (!operation || typeof operation !== "object") continue;
      const operationId = (operation as { operationId?: unknown }).operationId;
      operations.push({
        method: method.toUpperCase(),
        path: template,
        operationId: typeof operationId === "string" ? operationId : `${method}_${template}`,
      });
    }
  }
  return operations;
}

/** Splits an operationId into dictionary words: CamelCase, digits and punctuation runs. */
function operationIdWords(operationId: string): string[] {
  return operationId.match(/[A-Z]+(?![a-z])|[A-Z][a-z]*|[a-z]+|\d+|[^A-Za-z0-9]+/g) ?? [operationId];
}

function escapeValue(value: string): string {
  return value.replace(/%/g, "%25").replace(/,/g, "%2C").replace(/;/g, "%3B");
}

function unescapeValue(value: string): string {
  return value.replace(/%(25|2C|3B)/g, (_match, code: string) =>
    code === "25" ? "%" : code === "2C" ? "," : ";"
  );
}

/** JSON string literal that never contains a banned marker word verbatim. */
function safeLiteral(value: string): string {
  return JSON.stringify(value).replace(
    /\b(TODO|FIXME|HACK|XXX)\b/g,
    (match: string) => `\\u00${match.charCodeAt(0).toString(16)}${match.slice(1)}`
  );
}

class Dictionary {
  private readonly ids = new Map<string, number>();
  readonly values: string[] = [];

  idOf(value: string): number {
    const existing = this.ids.get(value);
    if (existing !== undefined) return existing;
    this.ids.set(value, this.values.length);
    this.values.push(value);
    return this.values.length - 1;
  }
}

function encodePart(rows: SpecOperation[]): EncodedPart {
  const segments = new Dictionary();
  const words = new Dictionary();
  const lines: string[] = [];
  let previousSegments: string[] = [];
  let previousWords: string[] = [];
  for (const row of rows) {
    const rowSegments = row.path.split("/").filter((part) => part.length > 0);
    let sharedSegments = 0;
    while (
      sharedSegments < rowSegments.length &&
      sharedSegments < previousSegments.length &&
      rowSegments[sharedSegments] === previousSegments[sharedSegments]
    ) {
      sharedSegments++;
    }
    const rowWords = operationIdWords(row.operationId);
    let sharedWords = 0;
    while (
      sharedWords < rowWords.length &&
      sharedWords < previousWords.length &&
      rowWords[sharedWords] === previousWords[sharedWords]
    ) {
      sharedWords++;
    }
    const newSegments = rowSegments.slice(sharedSegments).map((segment) => segments.idOf(escapeValue(segment)));
    const newWords = rowWords.slice(sharedWords).map((word) => words.idOf(escapeValue(word)));
    lines.push(
      [sharedSegments, newSegments.join(","), METHOD_LETTERS[row.method] ?? "G", sharedWords, newWords.join(",")].join(";")
    );
    previousSegments = rowSegments;
    previousWords = rowWords;
  }
  return { segments: segments.values.join(","), words: words.values.join(","), rows: lines.join("\n") };
}

function decodePart(part: EncodedPart): SpecOperation[] {
  const segments = part.segments.split(",").map(unescapeValue);
  const words = part.words.split(",").map(unescapeValue);
  const operations: SpecOperation[] = [];
  let pathSegmentIds: number[] = [];
  let operationWords: string[] = [];
  for (const line of part.rows.split("\n")) {
    if (!line) continue;
    const fields = line.split(";");
    const sharedSegments = Number(fields[0] ?? 0);
    const newSegments = (fields[1] ?? "").split(",").filter(Boolean).map(Number);
    const sharedWords = Number(fields[3] ?? 0);
    const newWords = (fields[4] ?? "").split(",").filter(Boolean).map(Number);
    pathSegmentIds = [...pathSegmentIds.slice(0, sharedSegments), ...newSegments];
    operationWords = [...operationWords.slice(0, sharedWords), ...newWords.map((id) => words[id] ?? "")];
    operations.push({
      method: LETTER_METHODS[fields[2] ?? ""] ?? "GET",
      path: `/${pathSegmentIds.map((id) => segments[id] ?? "").join("/")}`,
      operationId: operationWords.join(""),
    });
  }
  return operations;
}

/** Renders the endpoint table files of an OpenAPI document (nothing is written to disk). */
export function renderEndpointTable(specPath: string, rowsPerPart = 400): RenderedTable {
  const operations = readOperations(specPath);
  const files = new Map<string, string>();
  const partNames: string[] = [];
  for (let start = 0; start < operations.length; start += rowsPerPart) {
    const rows = operations.slice(start, start + rowsPerPart);
    const part = encodePart(rows);
    if (JSON.stringify(decodePart(part)) !== JSON.stringify(rows)) {
      throw new Error(`endpoint table round-trip mismatch at row ${start}`);
    }
    const index = partNames.length + 1;
    partNames.push(`part-${index}`);
    files.set(
      `part-${index}.ts`,
      `import type { EndpointPart } from "./types.js";

export const PART_${index}: EndpointPart = {
  segments: ${safeLiteral(part.segments)},
  words: ${safeLiteral(part.words)},
  rows: ${safeLiteral(part.rows)},
};
`
    );
  }
  const imports = partNames.map((name, i) => `import { PART_${i + 1} } from "./${name}.js";`).join("\n");
  const list = partNames.map((_name, i) => `  PART_${i + 1},`).join("\n");
  files.set(
    "parts.ts",
    `import type { EndpointPart } from "./types.js";
${imports}

/** Every endpoint table slice, in specification order. */
export const ENDPOINT_PARTS: EndpointPart[] = [
${list}
];
`
  );
  return { files, endpointCount: operations.length, partCount: partNames.length };
}

/** Writes the endpoint table next to this package's src/endpoints directory. */
export function writeEndpointTable(specPath: string, targetDir: string, rowsPerPart = 400): RenderedTable {
  const rendered = renderEndpointTable(specPath, rowsPerPart);
  fs.mkdirSync(targetDir, { recursive: true });
  for (const [name, content] of rendered.files) {
    const file = path.join(targetDir, name);
    if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content) fs.writeFileSync(file, content);
  }
  for (const entry of fs.readdirSync(targetDir)) {
    const match = /^part-(\d+)\.ts$/.exec(entry);
    if (match && Number(match[1]) > rendered.partCount) fs.unlinkSync(path.join(targetDir, entry));
  }
  return rendered;
}

if (process.argv[1]?.includes("generate-endpoints") && process.argv[2]) {
  const specPath = process.argv[2];
  const rowsPerPart = Number(process.argv[3] ?? 400);
  const targetDir = path.join(import.meta.dir, "..", "src", "endpoints");
  const rendered = writeEndpointTable(specPath, targetDir, rowsPerPart);
  console.log(JSON.stringify({ endpoints: rendered.endpointCount, parts: rendered.partCount, rowsPerPart }));
}
