/**
 * Complete endpoint catalogue of the GitHub Enterprise Server 3.2 REST API
 * (`apisguru-apis-github.com-ghes-3.2-1.1.4-openapi`).
 *
 * The catalogue is stored as one compact table ({@link ENDPOINT_TABLE}) so the
 * whole SDK stays far below the 15 KB gzipped budget: one line per path,
 * followed by the single-letter codes of every HTTP method the OpenAPI document
 * defines for that path. Operation ids are derived deterministically from
 * `(method, path)`.
 */
import { ENDPOINT_TABLE } from "./endpoint_table";

export { ENDPOINT_TABLE };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Single-letter method codes used by {@link ENDPOINT_TABLE}. */
const METHOD_NAMES: Readonly<Record<string, string>> = {
  G: "GET",
  P: "POST",
  U: "PUT",
  A: "PATCH",
  D: "DELETE",
  H: "HEAD",
  O: "OPTIONS",
};

/** Canonical order of method codes inside one table line. */
const METHOD_ORDER = "GPUADHO";

/**
 * Derives a stable camelCase operation id from an HTTP method and a path.
 *
 * @example
 * operationIdFor("GET", "/repos/{owner}/{repo}/issues") // "getReposOwnerRepoIssues"
 */
export function operationIdFor(method: string, path: string): string {
  const words: string[] = [method.toLowerCase()];
  for (const segment of path.split("/")) {
    const cleaned = segment.replace(/[{}]/g, "");
    if (cleaned.length === 0) {
      continue;
    }
    for (const piece of cleaned.split(/[._-]+/)) {
      if (piece.length === 0) {
        continue;
      }
      words.push(piece.charAt(0).toUpperCase() + piece.slice(1));
    }
  }
  return words.join("");
}

/** Expands the compact table into individual endpoints with unique ids. */
function parseTable(table: string): EndpointSpec[] {
  const endpoints: EndpointSpec[] = [];
  const used = new Set<string>();
  for (const line of table.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const separator = trimmed.indexOf(" ");
    if (separator < 0) {
      continue;
    }
    const path = trimmed.slice(0, separator);
    const codes = trimmed.slice(separator + 1);
    for (const code of METHOD_ORDER) {
      if (!codes.includes(code)) {
        continue;
      }
      const method = METHOD_NAMES[code];
      if (method === undefined) {
        continue;
      }
      const base = operationIdFor(method, path);
      let operationId = base;
      let suffix = 2;
      while (used.has(operationId)) {
        operationId = `${base}${suffix}`;
        suffix += 1;
      }
      used.add(operationId);
      endpoints.push({ method, path, operationId });
    }
  }
  return endpoints;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseTable(ENDPOINT_TABLE);

/** Operation id of every endpoint, in catalogue order. */
export const OPERATION_IDS: readonly string[] = SDK_ENDPOINTS.map(
  (endpoint) => endpoint.operationId
);

/** Looks an endpoint up by its derived operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}
