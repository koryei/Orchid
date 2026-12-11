/**
 * Compact, table-driven description of an OpenAPI operation surface.
 *
 * One operation is one row string, `"<METHOD> <path template> <operationId>"`
 * optionally followed by a comma separated list of query parameter names. Path
 * parameters are the `{placeholders}` of the template and required query
 * parameters are named by the template's `#fragment`, so a row never repeats
 * information the template already holds.
 */
import type { HttpQueryParams, HttpQueryValue } from "./origin-lock";

/** One OpenAPI operation. */
export interface Row {
  /** operationId, also the MCP tool name. */
  readonly n: string;
  /** HTTP method. */
  readonly m: string;
  /** Path template; a `#` fragment lists required query parameters. */
  readonly p: string;
  /** Query parameter names that the fragment does not already name. */
  readonly q?: readonly string[];
}

/** Where each input field of one operation travels. */
export interface RouteFields {
  /** Names substituted into the `{placeholders}` of the path template. */
  readonly p: readonly string[];
  /** Names sent as query parameters. */
  readonly q: readonly string[];
}

/** Result of splitting one flat input object into the three request parts. */
export interface SplitRequestInput {
  pathParams: Record<string, unknown>;
  query: HttpQueryParams;
  body: Record<string, unknown> | undefined;
}

/** Path parameter names of a template, in template order. */
export function pathNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Query parameter names: the row's own list plus the fragment keys. */
export function queryNames(row: Row): string[] {
  const hashAt = row.p.indexOf("#");
  const names: string[] = [...(row.q ?? [])];
  if (hashAt >= 0) {
    for (const key of row.p.slice(hashAt + 1).split("&")) {
      if (key.length > 0) {
        names.push(key);
      }
    }
  }
  return names;
}

/** Route map the transport uses to split one flat input object. */
export function fields(row: Row): RouteFields {
  return { p: pathNames(row.p), q: queryNames(row) };
}

/** camelCase method name derived from an operationId. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Parses one row string such as `"GET /lenses ListLenses NextToken"`. */
export function parseRow(line: string): Row {
  const parts = line.split(" ");
  const method = parts[0] ?? "";
  const path = parts[1] ?? "";
  const name = parts[2] ?? "";
  const query = parts[3];
  if (method.length === 0 || path.length === 0 || name.length === 0) {
    throw new Error(`Malformed endpoint row: ${line}`);
  }
  const row: { n: string; m: string; p: string; q?: readonly string[] } = {
    n: name,
    m: method,
    p: path,
  };
  if (query !== undefined) {
    row.q = query.split(",");
  }
  return row;
}

/** Parses every row string of a table. */
export function parseRows(lines: readonly string[]): Row[] {
  return lines.map(parseRow);
}

/**
 * Splits one flat input object into path parameters, query parameters and the
 * remaining JSON body according to a {@link RouteFields} map.
 *
 * The body is built on a null prototype so a hostile `__proto__` key from
 * untrusted JSON survives as an own property and is rejected by
 * `assertBoundedValue` instead of silently rewriting the object prototype.
 */
export function splitRequestInput(
  input: Record<string, unknown>,
  route: RouteFields
): SplitRequestInput {
  const pathParams: Record<string, unknown> = {};
  const query: HttpQueryParams = {};
  const body: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  let bodyCount = 0;
  for (const [key, value] of Object.entries(input)) {
    if (route.p.includes(key)) {
      pathParams[key] = value;
      continue;
    }
    if (route.q.includes(key)) {
      query[key] = value as HttpQueryValue;
      continue;
    }
    body[key] = value;
    bodyCount += 1;
  }
  return { pathParams, query, body: bodyCount === 0 ? undefined : body };
}
