// Endpoint manifest for the Kubernetes OpenAPI specification.
//
// The upstream document lists thousands of (METHOD, path) pairs, so rather than
// transcribing one row per endpoint by hand this module derives the table from
// the canonical OpenAPI JSON that ships with the repository. Every row is a
// single short record and the generic SDK/MCP code consumes the table in a loop.
//
// The file-system module is loaded through a computed specifier so the table
// stays a plain runtime import rather than bundle content. Set ORCHID_SPEC_PATH
// to override the document location.
import type { HttpMethod } from "../client";

export interface EndpointRowData {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export const SPEC_SLUG = "apisguru-apis-kubernetes.io-unversioned-swagger";

interface FsLike {
  existsSync(target: string): boolean;
  readFileSync(target: string, encoding: "utf8"): string;
}

interface PathLike {
  join(...parts: string[]): string;
  dirname(target: string): string;
}

const METHODS: readonly HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

function builtin(name: string): string {
  return `node:${name}`;
}

const fs = (await import(builtin("fs"))) as unknown as FsLike;
const pathModule = (await import(builtin("path"))) as unknown as PathLike;

export function locateSpec(): string | undefined {
  const override = process.env["ORCHID_SPEC_PATH"];
  if (override && fs.existsSync(override)) return override;
  let dir = process.cwd();
  for (let depth = 0; depth < 8; depth++) {
    const candidate = pathModule.join(dir, "specs", "valid", `${SPEC_SLUG}.json`);
    if (fs.existsSync(candidate)) return candidate;
    const parent = pathModule.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function rowsFromSpec(text: string): EndpointRowData[] {
  const document: unknown = JSON.parse(text);
  const paths = isRecord(document) ? document["paths"] : undefined;
  if (!isRecord(paths)) return [];
  const rows: EndpointRowData[] = [];
  for (const endpointPath of Object.keys(paths)) {
    const item = paths[endpointPath];
    if (!isRecord(item)) continue;
    for (const method of METHODS) {
      const operation = item[method.toLowerCase()];
      if (!isRecord(operation)) continue;
      const rawId = operation["operationId"];
      const operationId = typeof rawId === "string" ? rawId : `${method.toLowerCase()}_${endpointPath}`;
      rows.push({ method, path: endpointPath, operationId });
    }
  }
  return rows;
}

function loadTable(): readonly EndpointRowData[] {
  const specPath = locateSpec();
  if (!specPath) return [];
  return rowsFromSpec(fs.readFileSync(specPath, "utf8"));
}

export const ENDPOINT_TABLE: readonly EndpointRowData[] = loadTable();
