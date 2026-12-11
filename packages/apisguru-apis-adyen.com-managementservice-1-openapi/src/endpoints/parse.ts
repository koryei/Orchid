/**
 * Endpoint row parsing for the Adyen Management API v1 SDK.
 *
 * Rows are the single source of truth for endpoint metadata, so parity with
 * the OpenAPI document is structural rather than hand-maintained.
 */
import type { EndpointSpec, ParameterSpec } from "../types";

const PATH_PARAM = /\{([^}]+)\}/g;

/**
 * Expands one table row into endpoint metadata.
 *
 * Row grammar: `METHOD /path` with `{name}` path parameters, an optional
 * `?a,b!` query list (`!` = required) and a trailing `#` for writes without a
 * JSON body.
 */
export function parseRow(row: string): EndpointSpec {
  const gap = row.indexOf(" ");
  const method = row.slice(0, gap);
  const rest = row.slice(gap + 1);
  const queryAt = rest.indexOf("?");
  const path = rest.split(/[?#]/)[0] ?? rest;
  const params: ParameterSpec[] = [...path.matchAll(PATH_PARAM)].map((match) => ({
    name: match[1] ?? "",
    in: "path",
    required: true,
  }));
  if (queryAt >= 0) {
    for (const raw of rest.slice(queryAt + 1).split(/[,#]/)) {
      if (raw.length === 0) continue;
      const required = raw.endsWith("!");
      params.push({ name: required ? raw.slice(0, -1) : raw, in: "query", required });
    }
  }
  return {
    method,
    path,
    operationId: `${method.toLowerCase()}${path.replace(/[{}]/g, "").replace(/\//g, "-")}`,
    summary: path,
    params,
    hasBody: method !== "GET" && !rest.includes("#"),
  };
}
