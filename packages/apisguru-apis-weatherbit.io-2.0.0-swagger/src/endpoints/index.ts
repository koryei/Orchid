import { ENDPOINTS_PART_1 } from "./part-1.ts";
import { ENDPOINTS_PART_2 } from "./part-2.ts";
import type { EndpointRow, ParamValue } from "./types.ts";

export type { EndpointRow, ParamValue } from "./types.ts";

/** Every operation documented by the Weatherbit OpenAPI specification. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

/**
 * Collapse consecutive separators so that table rows which differ only by
 * sibling path parameters (`/current/airquality?city_id={city_id}` and
 * `/current/airquality?lat={lat}&lon={lon}`) keep distinct operation ids.
 */
function normalize(text: string): string {
  return text
    .replace(/\{[^}]+\}/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

/** Split a table path into its template path and inline query template. */
export function splitPath(pathWithQuery: string): { path: string; query: string } {
  const index = pathWithQuery.indexOf("?");
  if (index < 0) return { path: pathWithQuery, query: "" };
  return { path: pathWithQuery.slice(0, index), query: pathWithQuery.slice(index + 1) };
}

/** Names of the `{param}` placeholders inside a template string. */
export function templateNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** Stable operation identifier derived from method and path. */
export function operationIdOf(method: string, pathWithQuery: string): string {
  const { path, query } = splitPath(pathWithQuery);
  const base = normalize(path) || "root";
  const suffix = query ? `_${normalize(query)}` : "";
  return `${method.toLowerCase()}_${base}${suffix}`;
}

/** Fill `{param}` placeholders; unresolved placeholders are dropped. */
export function fillTemplate(template: string, params: Record<string, ParamValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_full, name: string) => {
    const value = params[name];
    return value === undefined ? "" : encodeURIComponent(String(value));
  });
}

/** Bare path with every placeholder removed, e.g. `/current/airquality`. */
export function staticPath(pathWithQuery: string): string {
  return splitPath(pathWithQuery)
    .path.replace(/\/+$/, "")
    .replace(/\{[^}]+\}/g, "")
    .replace(/\/+$/, "");
}

/** Path template with placeholders kept, e.g. `/current?lat={lat}&lon={lon}`. */
export function templatePath(pathWithQuery: string): string {
  const { path, query } = splitPath(pathWithQuery);
  return query ? `${path}?${query}` : path;
}

/** Names of all placeholders in a row, path and query alike. */
export function rowParamNames(pathWithQuery: string): string[] {
  return templateNames(pathWithQuery);
}
