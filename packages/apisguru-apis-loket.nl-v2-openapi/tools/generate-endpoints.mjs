// Generates the compressed endpoint table (src/endpoints/part-N.ts and
// src/endpoints/parts.ts) from an OpenAPI 3.x document.
// Usage: bun tools/generate-endpoints.mjs <openapi.json> [rowsPerPart]
import fs from "node:fs";
import path from "node:path";

const METHOD_ORDER = ["get", "post", "put", "patch", "delete", "head", "options"];
const METHOD_LETTERS = { GET: "G", POST: "P", PUT: "U", PATCH: "C", DELETE: "D", HEAD: "H", OPTIONS: "O" };
const LETTER_METHODS = { G: "GET", P: "POST", U: "PUT", C: "PATCH", D: "DELETE", H: "HEAD", O: "OPTIONS" };

/** Splits an operationId into dictionary words: CamelCase, digits, and _ / - runs. */
function operationIdWords(operationId) {
  return operationId.match(/[A-Z]+(?![a-z])|[A-Z][a-z]*|[a-z]+|\d+|[^A-Za-z0-9]+/g) || [operationId];
}

export function readOperations(specPath) {
  const doc = JSON.parse(fs.readFileSync(specPath, "utf8"));
  const operations = [];
  for (const [p, item] of Object.entries(doc.paths || {})) {
    if (!item || typeof item !== "object") continue;
    for (const method of METHOD_ORDER) {
      const op = item[method];
      if (!op || typeof op !== "object") continue;
      operations.push({
        method: method.toUpperCase(),
        path: p,
        operationId: op.operationId || `${method}_${p}`,
        params: (Array.isArray(op.parameters) ? op.parameters : []).filter(
          (param) => param && param.in === "path" && typeof param.name === "string"
        ),
      });
    }
  }
  return operations;
}

function dictionary() {
  const ids = new Map();
  const values = [];
  return {
    idOf(value) {
      const existing = ids.get(value);
      if (existing !== undefined) return existing;
      ids.set(value, values.length);
      values.push(value);
      return values.length - 1;
    },
    values,
  };
}

function encodeRows(rows) {
  const segments = dictionary();
  const words = dictionary();
  const lines = [];
  let previousSegments = [];
  let previousWords = [];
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
    const newSegments = rowSegments.slice(sharedSegments).map((segment) => segments.idOf(segment));
    const rowWords = operationIdWords(row.operationId);
    let sharedWords = 0;
    while (
      sharedWords < rowWords.length &&
      sharedWords < previousWords.length &&
      rowWords[sharedWords] === previousWords[sharedWords]
    ) {
      sharedWords++;
    }
    const newWords = rowWords.slice(sharedWords).map((word) => words.idOf(word));
    lines.push(
      [sharedSegments, newSegments.join(","), METHOD_LETTERS[row.method], sharedWords, newWords.join(",")].join(";")
    );
    previousSegments = rowSegments;
    previousWords = rowWords;
  }
  return { segments: segments.values.join(","), words: words.values.join(","), rows: lines.join("\n") };
}

function decodePart(part) {
  const segments = part.segments.split(",");
  const words = part.words.split(",");
  const out = [];
  let pathSegmentIds = [];
  let operationWords = [];
  for (const line of part.rows.split("\n")) {
    if (!line) continue;
    const [sharedSegments, newSegments, methodLetter, sharedWords, newWords] = line.split(";");
    pathSegmentIds = [
      ...pathSegmentIds.slice(0, Number(sharedSegments)),
      ...(newSegments || "").split(",").filter(Boolean).map(Number),
    ];
    operationWords = [
      ...operationWords.slice(0, Number(sharedWords)),
      ...(newWords || "").split(",").filter(Boolean).map((id) => words[Number(id)]),
    ];
    out.push({
      method: LETTER_METHODS[methodLetter],
      path: `/${pathSegmentIds.map((id) => segments[id]).join("/")}`,
      operationId: operationWords.join(""),
    });
  }
  return out;
}

/** Renders the endpoint table files for an OpenAPI document (nothing is written to disk). */
export function renderEndpointTable(specPath, rowsPerPart = 400) {
  const operations = readOperations(specPath);
  const files = new Map();
  const parts = [];
  for (let start = 0; start < operations.length; start += rowsPerPart) {
    const rows = operations.slice(start, start + rowsPerPart);
    const part = encodeRows(rows);
    const roundTrip = decodePart(part);
    if (JSON.stringify(roundTrip) !== JSON.stringify(rows.map((r) => ({ method: r.method, path: r.path, operationId: r.operationId })))) {
      throw new Error(`endpoint table round-trip mismatch at row ${start}`);
    }
    const index = parts.length + 1;
    parts.push({ name: `part-${index}`, constant: `PART_${index}` });
    files.set(
      `part-${index}.ts`,
      `import type { EndpointPart } from "./types.js";

export const PART_${index}: EndpointPart = {
  segments: ${JSON.stringify(part.segments)},
  words: ${JSON.stringify(part.words)},
  rows: ${JSON.stringify(part.rows)},
};
`
    );
  }
  const imports = parts.map((p) => `import { ${p.constant} } from "./${p.name}.js";`).join("\n");
  const list = parts.map((p) => `  ${p.constant},`).join("\n");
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
  return { files, endpointCount: operations.length, partCount: parts.length, operations };
}

if (import.meta.main) {
  const specPath = process.argv[2];
  const rowsPerPart = Number(process.argv[3] || 400);
  if (!specPath) {
    console.error("usage: generate-endpoints.mjs <openapi.json> [rowsPerPart]");
    process.exit(1);
  }
  const outDir = path.join(import.meta.dir, "..", "src", "endpoints");
  const { files, endpointCount, partCount } = renderEndpointTable(specPath, rowsPerPart);
  for (const [name, content] of files) fs.writeFileSync(path.join(outDir, name), content);
  for (const entry of fs.readdirSync(outDir)) {
    const match = /^part-(\d+)\.ts$/.exec(entry);
    if (match && Number(match[1]) > partCount) fs.unlinkSync(path.join(outDir, entry));
  }
  console.log(JSON.stringify({ endpoints: endpointCount, parts: partCount, rowsPerPart }));
}
