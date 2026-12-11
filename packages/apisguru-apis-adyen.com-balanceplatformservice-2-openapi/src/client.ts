/**
 * Zero-dependency TypeScript SDK for the Adyen Configuration API (Balance
 * Platform Service v2).
 *
 * Every operation is one short row in ROUTES; the SDK method surface is
 * installed from that table, so 100% OpenAPI parity costs almost no bytes.
 */
import { BalancePlatformClient } from "./base";
import { ROUTES } from "./routes";
import type { BalancePlatformClientConfig, JsonObject, RequestOptions } from "./models";

export {
  FORBIDDEN_JSON_KEYS,
  TokenRefresher,
  assertSafeHeader,
  assertSafePathParam,
  findHostileInput,
  redactUrl,
  sanitizeJsonValue,
} from "./security";

export type { HardeningLimits } from "./security";

export {
  BalancePlatformApiError,
  DEFAULT_BASE_URL,
  MAX_RETRY_DELAY_MS,
  RETRYABLE_STATUS_CODES,
  BalancePlatformClient,
  buildQuery,
  fillPath,
  retryDelayMs,
} from "./base";

export { SDK_ENDPOINTS, SDK_OPERATIONS } from "./routes";

export type { Route, SdkMethodName } from "./routes";

export type * from "./models";

type GeneratedMethod = (this: BalancePlatformClient, ...args: unknown[]) => Promise<unknown>;

const endpoints = BalancePlatformClient.prototype as unknown as Record<string, GeneratedMethod>;

for (const [method, path, sdkMethod, queryFlag] of ROUTES) {
  const pathParamNames = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
  const takesBody = method === "POST" || method === "PATCH";
  endpoints[sdkMethod] = function generated(this: BalancePlatformClient, ...args: unknown[]) {
    const pathParams: Record<string, string> = {};
    let index = 0;
    for (const name of pathParamNames) {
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

/** Creates a client with the given configuration. */
export function createClient(config: BalancePlatformClientConfig = {}): BalancePlatformClient {
  return new BalancePlatformClient(config);
}
