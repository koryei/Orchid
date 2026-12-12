/**
 * Installs one thin SDK method per endpoint row on the client prototype.
 *
 * The convention mirrors the OpenAPI document: path parameters first, then
 * the JSON body for write operations, then the query object, then the request
 * options.
 */
import { BalancePlatformClient } from "./transport";
import { ROUTES, pathParamNames } from "./routes";
import type { JsonObject, RequestOptions } from "./models";

type GeneratedMethod = (this: BalancePlatformClient, ...args: unknown[]) => Promise<unknown>;

/** Adds every route of {@link ROUTES} to the client prototype. */
export function installMethods(client: typeof BalancePlatformClient): void {
  const endpoints = client.prototype as unknown as Record<string, GeneratedMethod>;
  for (const [method, path, sdkMethod, queryFlag] of ROUTES) {
    const names = pathParamNames(path);
    const takesBody = method === "POST" || method === "PATCH";
    endpoints[sdkMethod] = function generated(this: BalancePlatformClient, ...args: unknown[]) {
      const pathParams: Record<string, string> = {};
      let index = 0;
      for (const name of names) {
        pathParams[name] = String(args[index]);
        index += 1;
      }
      const body = takesBody ? (args[index] as JsonObject | undefined) : undefined;
      if (takesBody) {
        index += 1;
      }
      const query = queryFlag === undefined ? undefined : (args[index] as Record<string, unknown>);
      if (queryFlag !== undefined) {
        index += 1;
      }
      const request = args[index] as RequestOptions | undefined;
      return this.request(method, path, { pathParams, body, query, request });
    };
  }
}
