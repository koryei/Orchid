/**
 * Shared runtime platform of the DocSpring SDK.
 *
 * The implementation lives in the `@factory/core` kit; this module is the
 * package-local entry point used by the client, the MCP server and the tests.
 */
export { ApiError, DocspringClient } from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/transport";

export { installMethods } from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/methods";

export type { DocspringClientMethods } from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/methods-types";

export { SDK_ENDPOINTS, ROWS } from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/endpoints";

export {
  assertSafeKey,
  assertSafeJson,
  assertSafePayload,
  basicAuthHeader,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-formapi.io-v1-openapi/security";
