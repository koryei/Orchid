/**
 * Table-driven SDK surface: the endpoint manifest and the camel-cased client
 * methods generated from the route table.
 *
 * This module stays free of `zod` so the SDK bundle carries no schema runtime.
 */
import { AdExchangeBuyerClient, operationId } from "./transport";
import type { RouteSpec } from "./routes";
import type { CallParams, EndpointSpec } from "./types";

/** Signature of every generated SDK method. */
export type SdkMethod = (
  params?: CallParams,
  body?: Record<string, unknown>
) => Promise<Record<string, unknown>>;

/** `accounts_clients_list` becomes `accountsClientsList`, one step at a time. */
export type MethodName<T extends string> = T extends `${infer Head}_${infer Rest}`
  ? `${Head}${Capitalize<MethodName<Rest>>}`
  : T;

/** Generated methods of the SDK client, keyed by camel-cased tool name. */
export type MethodTable<T extends string> = { [K in T as MethodName<K>]: SdkMethod };

/** Camel-cased SDK method name of a tool name (`accounts_clients_list`). */
export function methodName(tool: string): string {
  const [head, ...rest] = tool.split("_");
  return [head ?? "", ...rest.map((part) => part.charAt(0).toUpperCase() + part.slice(1))].join("");
}

/** Endpoint manifest of the API, one entry per route. */
export function buildEndpoints(routes: readonly RouteSpec[]): EndpointSpec[] {
  return routes.map((route) => ({
    method: route.method,
    path: route.path,
    operationId: operationId(route.method, route.path),
  }));
}

/** Adds one camel-cased method per route to a client instance. */
export function attachMethods<T extends string>(
  client: AdExchangeBuyerClient,
  routes: readonly RouteSpec<T>[]
): MethodTable<T> {
  const methods: Record<string, SdkMethod> = {};
  for (const route of routes) {
    methods[methodName(route.tool)] = (params, body) =>
      client.call<Record<string, unknown>>(
        [route.method, route.path],
        params,
        undefined,
        body
      );
  }
  return methods as MethodTable<T>;
}
