/**
 * Splits one flat method argument object into path parameters, query
 * parameters and a JSON body, using an endpoint's path template as the map.
 */
import type { RpEndpoint, RpOperationInput, RpQueryValue } from "./azure-rp-client";

const PATH_PARAM = /\{([^}]+)\}/g;

/** Query parameter name of a camelCase argument. */
const QUERY_ALIASES: ReadonlyMap<string, string> = new Map([
  ["apiVersion", "api-version"],
  ["skipToken", "$skipToken"],
]);

/** Path parameter names of a template, in declaration order. */
export function rpPathNames(template: string): readonly string[] {
  return [...template.matchAll(PATH_PARAM)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

/**
 * Maps a flat argument object onto {@link RpOperationInput}:
 * template placeholders become path parameters, `body` becomes the JSON body,
 * `apiVersion`/`skipToken` become `api-version`/`$skipToken`, and any other
 * field is forwarded as a query parameter.
 */
export function splitRpInput(endpoint: RpEndpoint, input: Record<string, unknown> = {}): RpOperationInput {
  const names = rpPathNames(endpoint.path);
  const path: Record<string, string> = {};
  const query: Record<string, RpQueryValue> = {};
  let body: unknown;
  for (const [key, value] of Object.entries(input)) {
    if (names.includes(key)) {
      path[key] = String(value);
      continue;
    }
    if (key === "body") {
      body = value;
      continue;
    }
    query[QUERY_ALIASES.get(key) ?? key] = value as RpQueryValue;
  }
  const out: RpOperationInput = { path, query };
  if (body !== undefined) {
    out.body = body;
  }
  return out;
}
