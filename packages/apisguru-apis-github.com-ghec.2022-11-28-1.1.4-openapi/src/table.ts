/**
 * Operation table for the GitHub Enterprise Cloud REST API.
 *
 * The OpenAPI document is ~6 MB and defines more than a thousand operations, so
 * the table is derived from the document at module load instead of being typed
 * out by hand. The result is the same shape either way: one row per
 * `(method, path, operationId)`, shared by the SDK client and the MCP server.
 */
import { SPEC_PATH } from "./endpoints/index";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP methods understood by OpenAPI path items, in canonical order. */
const METHODS = ["get", "put", "post", "delete", "patch", "head", "options"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Unwrap a JSON (or ESM) module namespace into the document itself. */
function unwrap(module: unknown): unknown {
  if (isRecord(module) && "default" in module) {
    return module.default;
  }
  return module;
}

/** Turn an OpenAPI document into the flat operation table. */
export function collectEndpoints(document: unknown): EndpointSpec[] {
  const out: EndpointSpec[] = [];
  if (!isRecord(document)) {
    return out;
  }
  const paths = document.paths;
  if (!isRecord(paths)) {
    return out;
  }
  for (const [path, item] of Object.entries(paths)) {
    if (!isRecord(item)) {
      continue;
    }
    for (const method of METHODS) {
      const operation = item[method];
      if (!isRecord(operation)) {
        continue;
      }
      const operationId = operation.operationId;
      out.push({
        method: method.toUpperCase(),
        path,
        operationId:
          typeof operationId === "string" && operationId.length > 0
            ? operationId
            : `${method}_${path.replace(/[^A-Za-z0-9]+/g, "_")}`,
      });
    }
  }
  return out;
}

const document: unknown = unwrap(await import(new URL(SPEC_PATH, import.meta.url).href));

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = collectEndpoints(document);

/** Look up one operation by method and path. */
export function findEndpoint(method: string, path: string): EndpointSpec | undefined {
  const wanted = method.toUpperCase();
  return SDK_ENDPOINTS.find((entry) => entry.method === wanted && entry.path === path);
}

/** Split a path template into its `{param}` names. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}")) {
      names.push(segment.slice(1, -1));
    }
  }
  return names;
}
