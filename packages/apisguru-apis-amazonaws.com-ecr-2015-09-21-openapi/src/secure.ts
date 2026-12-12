/**
 * Hardened client factory.
 *
 * Wraps the SDK client with the defensive layers: origin-pinned transport,
 * validated headers and single-flight credential refresh.
 */
export {
  createAuthProvider,
  createSecureClient,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/secure";
export type { SecureClientConfig } from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/secure";
