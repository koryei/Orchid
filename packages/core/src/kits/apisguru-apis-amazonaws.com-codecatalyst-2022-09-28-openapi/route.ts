/**
 * Table-driven routing of OpenAPI operations.
 *
 * One operation is one row string, `"<METHOD> <path template> <operationId>"`
 * optionally followed by `body` and by `?name,name` query parameter names. Path
 * parameters are the `{placeholders}` of the template, so a row never repeats
 * information the template already holds.
 *
 * Two entry points are provided: {@link routeArgs} maps positional method
 * arguments (path parameters in template order, then the payload, then the call
 * options) and {@link splitInput} maps one flat input object such as an MCP tool
 * argument bag.
 */
import type { CallOptions, JsonObject, QueryValue } from "./types";

/** One OpenAPI operation. */
export interface OperationRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** True when the operation accepts a JSON request body. */
  readonly hasBody: boolean;
  /** Query parameter names accepted by the operation. */
  readonly query: readonly string[];
}

/** Path parameter names of a template, in template order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** camelCase method name derived from an operation id. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Parses one row string such as `"POST /v1/spaces ListSpaces body"`. */
export function parseOperationRow(line: string): OperationRow {
  const parts = line.split(" ");
  const method = parts[0] ?? "";
  const path = parts[1] ?? "";
  const operationId = parts[2] ?? "";
  if (method.length === 0 || path.length === 0 || operationId.length === 0) {
    throw new Error(`Malformed operation row: ${line}`);
  }
  let hasBody = false;
  const query: string[] = [];
  for (const token of parts.slice(3)) {
    if (token === "body") {
      hasBody = true;
    } else if (token.startsWith("?") && token.length > 1) {
      query.push(...token.slice(1).split(","));
    }
  }
  return { method, path, operationId, hasBody, query };
}

/** Parses every row string of a table. */
export function parseOperationRows(lines: readonly string[]): OperationRow[] {
  return lines.map(parseOperationRow);
}

/** The three request parts plus the call options of one invocation. */
export interface RoutedInput {
  readonly pathParams: Record<string, string | number>;
  readonly body: JsonObject | undefined;
  readonly query: Record<string, QueryValue>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toPathValue(value: unknown): string | number | undefined {
  if (typeof value === "string" || typeof value === "number") {
    return value;
  }
  if (value === undefined || value === null) {
    return undefined;
  }
  return String(value);
}

/**
 * Maps positional arguments onto the request parts.
 *
 * The order is: one argument per path parameter, then the payload (the JSON
 * body, or the query bag for a body-less operation that takes query
 * parameters), then the per-call options.
 */
export function routeArgs(op: OperationRow, args: readonly unknown[]): RoutedInput {
  const pathParams: Record<string, string | number> = {};
  let index = 0;
  for (const name of pathParamNames(op.path)) {
    const value = toPathValue(args[index]);
    index += 1;
    if (value !== undefined) {
      pathParams[name] = value;
    }
  }
  let body: JsonObject | undefined;
  let query: Record<string, QueryValue> = {};
  if (op.hasBody || op.query.length > 0) {
    const payload = args[index];
    index += 1;
    if (op.hasBody) {
      body = isRecord(payload) ? payload : {};
    } else if (isRecord(payload)) {
      query = payload as Record<string, QueryValue>;
    }
  }
  const options = args[index];
  if (isRecord(options) && isRecord(options.query)) {
    query = { ...query, ...(options.query as Record<string, QueryValue>) };
  }
  return { pathParams, body, query };
}

/** Extra per-call options carried by the last positional argument. */
export function routeOptions(op: OperationRow, args: readonly unknown[]): CallOptions {
  const offset = pathParamNames(op.path).length + (op.hasBody || op.query.length > 0 ? 1 : 0);
  const options = args[offset];
  return isRecord(options) ? (options as CallOptions) : {};
}

/**
 * Splits one flat input object into path parameters, query parameters and the
 * remaining JSON body. Fields that are neither path nor query parameters are
 * dropped for an operation without a body.
 */
export function splitInput(op: OperationRow, input: Record<string, unknown>): RoutedInput {
  const pathNames = new Set(pathParamNames(op.path));
  const queryNames = new Set(op.query);
  const pathParams: Record<string, string | number> = {};
  const query: Record<string, QueryValue> = {};
  const body: Record<string, unknown> = {};
  let bodyCount = 0;
  for (const [key, value] of Object.entries(input)) {
    if (pathNames.has(key)) {
      const text = toPathValue(value);
      if (text !== undefined) {
        pathParams[key] = text;
      }
      continue;
    }
    if (queryNames.has(key)) {
      query[key] = value as QueryValue;
      continue;
    }
    if (op.hasBody) {
      body[key] = value;
      bodyCount += 1;
    }
  }
  return { pathParams, body: bodyCount === 0 ? undefined : body, query };
}
