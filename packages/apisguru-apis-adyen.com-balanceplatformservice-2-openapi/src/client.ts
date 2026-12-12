/**
 * Zero-dependency TypeScript SDK for the Adyen Configuration API (Balance
 * Platform Service v2).
 *
 * The transport core, endpoint table and generated method surface live in the
 * shared `@factory/core` Balance Platform kit so this package stays tiny.
 */
import { BalancePlatformClient } from "@factory/core/kits/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/transport";
import { installMethods } from "@factory/core/kits/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/methods";
import type { BalancePlatformClientMethods } from "@factory/core/kits/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/methods-types";
import type { BalancePlatformClientConfig } from "@factory/core/kits/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/models";

declare module "@factory/core/kits/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/transport" {
  interface BalancePlatformClient extends BalancePlatformClientMethods {}
}

installMethods(BalancePlatformClient);

export {
  BalancePlatformApiError,
  DEFAULT_BASE_URL,
  MAX_RETRY_DELAY_MS,
  RETRYABLE_STATUS_CODES,
  buildQuery,
  fillPath,
  retryDelayMs,
} from "./base";

export { BalancePlatformClient } from "./base";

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

export { SDK_ENDPOINTS, SDK_OPERATIONS } from "./routes";

export type { Route, SdkMethodName } from "./routes";

export type * from "./models";

/** Creates a client with the given configuration. */
export function createClient(config: BalancePlatformClientConfig = {}): BalancePlatformClient {
  return new BalancePlatformClient(config);
}
