/**
 * Operation identifiers and argument splitting derived from the endpoint table
 * of AWS Migration Hub Orchestrator (2021-08-28).
 */
import type { RequestOptions } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/transport";
import type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";
import { ROUTES, type Route } from "./routes";

/** Every operation id of the endpoint table. */
export type OperationId = (typeof ROUTES)[number]["operationId"];

/** One entry of {@link DispatchArgs}. */
export interface DispatchArgs {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, unknown>;
  readonly body: JsonObject | undefined;
  readonly options: RequestOptions | undefined;
}

/** True when an argument is a request-options object rather than a query. */
function isOptions(value: unknown): value is RequestOptions {
  if (value === null || typeof value !== "object") return false;
  const keys = Object.keys(value);
  return keys.length > 0 && keys.every((key) => key === "signal" || key === "headers");
}

/** Path placeholder names of a route, in template order. */
export function routePathNames(route: Route): readonly string[] {
  const names: string[] = [];
  for (const match of route.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

/** Required query names declared by the `#fragment` of a route path. */
export function routeFragmentNames(route: Route): readonly string[] {
  const hashAt = route.path.indexOf("#");
  if (hashAt < 0) return [];
  return route.path
    .slice(hashAt + 1)
    .split("&")
    .filter((key) => key.length > 0);
}

/** Declared field names of a route, without the required marker. */
export function routeFieldNames(route: Route): readonly string[] {
  return route.fields.map((field) => (field.startsWith("!") ? field.slice(1) : field));
}

/** Query parameter names of a route: the fragment plus declared ones. */
export function routeQueryNames(route: Route): readonly string[] {
  const names = [...routeFragmentNames(route)];
  if (route.flags.includes("q")) {
    for (const name of routeFieldNames(route)) if (!names.includes(name)) names.push(name);
  }
  return names;
}

/**
 * Splits the positional arguments of a generated method into path parameters,
 * query parameters, a JSON body and per-call options.
 */
export function splitArgs(route: Route, args: readonly unknown[]): DispatchArgs {
  const pathParams: Record<string, string> = {};
  let index = 0;
  for (const name of routePathNames(route)) {
    pathParams[name] = String(args[index] ?? "");
    index += 1;
  }
  const requiredQuery = routeFragmentNames(route).length > 0;
  const optionalQuery = route.flags.includes("q");
  const query: Record<string, unknown> = {};
  if (requiredQuery || optionalQuery) {
    const next = args[index];
    if (requiredQuery || !isOptions(next)) {
      if (next !== null && typeof next === "object") Object.assign(query, next);
      index += 1;
    }
  }
  let body: JsonObject | undefined;
  if (route.flags.includes("b")) {
    const next = args[index];
    if (next !== null && typeof next === "object") body = next as JsonObject;
    index += 1;
  }
  const options = args[index] as RequestOptions | undefined;
  return { pathParams, query, body, options };
}
