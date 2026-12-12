/**
 * Compact, table-driven description of an OpenAPI operation surface.
 *
 * One operation is one row string:
 * `"<METHOD> <path template> <operationId> | description | query fields | body fields"`.
 * Path parameters are the `{placeholders}` of the template and required query
 * parameters are named by the template's `#fragment`, so a row never repeats
 * information the template already holds. A field suffixed with `?` is
 * optional; everything else is required.
 */
import { splitTemplate } from "./paths";
import type { EndpointSpec } from "./transport";

/** One OpenAPI operation. */
export interface Row {
  /** operationId, also the MCP tool name. */
  readonly n: string;
  /** HTTP method. */
  readonly m: string;
  /** Path template; a `#` fragment lists required query parameters. */
  readonly p: string;
  /** Query fields that the fragment does not already name. */
  readonly q: readonly string[];
  /** Body fields of a request with a JSON payload. */
  readonly b: readonly string[];
  /** Human readable summary shown by the MCP tool listing. */
  readonly d: string;
}

/** Splits a comma separated field list, keeping `?` optionality markers. */
function fields(text: string): string[] {
  if (text.length === 0) {
    return [];
  }
  return text
    .split(",")
    .map((field) => field.trim())
    .filter((field) => field.length > 0);
}

/** Name of a field entry without its `?` optionality marker. */
export function fieldName(field: string): string {
  return field.endsWith("?") ? field.slice(0, -1) : field;
}

/** True when a field entry is optional. */
export function fieldOptional(field: string): boolean {
  return field.endsWith("?");
}

/** Parses one row string. */
export function parseRow(line: string): Row {
  const [head = "", d = "", q = "", b = ""] = line.split("|").map((part) => part.trim());
  const [m = "", p = "", n = ""] = head.split(" ").filter((part) => part.length > 0);
  if (m === "" || p === "" || n === "") {
    throw new Error(`Malformed endpoint row: ${line}`);
  }
  return { n, m, p, q: fields(q), b: fields(b), d };
}

/** Parses every row string of a table. */
export function parseRows(lines: readonly string[]): Row[] {
  return lines.map(parseRow);
}

/** Expands rows into the endpoint manifest published by the SDK. */
export function endpointSpecs(rows: readonly Row[]): readonly EndpointSpec[] {
  return rows.map((row) => ({ method: row.m, path: row.p, operationId: row.n }));
}

/** Indexes rows by operation id for O(1) dispatch. */
export function indexRows(rows: readonly Row[]): ReadonlyMap<string, Row> {
  return new Map(rows.map((row) => [row.n, row]));
}

/** `{placeholder}` names of a row's path template, in declaration order. */
export function pathParamNames(row: Row): string[] {
  const names: string[] = [];
  for (const match of splitTemplate(row.p).path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Query parameter names that the template fragment declares as required. */
export function requiredQueryNames(row: Row): string[] {
  return splitTemplate(row.p).fragmentKeys;
}

/** True when the method carries a JSON request body. */
export function isBodyMethod(method: string): boolean {
  return method.startsWith("P");
}

/** camelCase SDK method name derived from an operationId. */
export function methodName(operationId: string): string {
  return operationId.replace(/^./, (char) => char.toLowerCase());
}
