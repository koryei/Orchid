import type { Route } from "./rows";
import type { HardenedAwsClient } from "./transport";
import type { PathParam, QueryValue, RequestOptions } from "./types";

/** Pagination query of the list operations, from the input attributes. */
function page(input: Readonly<Record<string, unknown>>): Readonly<Record<string, QueryValue>> {
  return {
    maxResults: input.maxResults as QueryValue,
    nextToken: input.nextToken as QueryValue,
  };
}

/** Copy of the input attributes without the path parameter. */
function rest(
  input: Readonly<Record<string, unknown>>,
  key: string | undefined
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const name of Object.keys(input)) {
    if (name !== key) {
      out[name] = input[name];
    }
  }
  return out;
}

/**
 * Dispatch one route row: the row supplies the method and path template, its
 * `key` names the path parameter, and a `#slot` moves that value into the query.
 */
export function dispatch<T>(
  client: HardenedAwsClient,
  route: Route,
  input: Readonly<Record<string, unknown>>,
  options: RequestOptions
): Promise<T> {
  const value = route.key === undefined ? undefined : input[route.key];
  const query: Record<string, QueryValue> =
    route.slot === undefined
      ? { ...page(input) }
      : { [route.slot]: input[route.slot] as QueryValue };
  const body =
    route.slot === undefined && route.method !== "GET" && route.method !== "DELETE"
      ? rest(input, route.key)
      : undefined;
  return client.send<T>(route.method, route.path, {
    pathParams:
      route.key === undefined || value === undefined
        ? undefined
        : { [route.key]: value as PathParam },
    query,
    body,
    headers: options.headers,
    signal: options.signal,
  });
}
