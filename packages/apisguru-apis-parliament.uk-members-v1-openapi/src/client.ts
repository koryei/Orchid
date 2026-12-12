/**
 * Zero-dependency TypeScript SDK for the UK Parliament Members API
 * (`apisguru-apis-parliament.uk-members-v1-openapi`).
 *
 * The request engine, the route table, the hardening primitives and the
 * payload models live in `@factory/core`; this module is the stable public
 * entry point of the package.
 */
import { SDK_ENDPOINTS as CORE_ENDPOINTS } from "@factory/core/kits/apisguru-apis-parliament.uk-members-v1-openapi/endpoints";

export {
  ApiError,
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-parliament.uk-members-v1-openapi/client";
export type { EndpointSpec } from "@factory/core/kits/apisguru-apis-parliament.uk-members-v1-openapi/client";
export {
  fillPath,
  pathParam,
  queryKey,
  redactSecrets,
  sanitizeHeader,
  stripDangerousKeys,
} from "@factory/core/kits/apisguru-apis-parliament.uk-members-v1-openapi/security";
export { placeholderNames } from "@factory/core/kits/apisguru-apis-parliament.uk-members-v1-openapi/endpoints";
export type * from "@factory/core/kits/apisguru-apis-parliament.uk-members-v1-openapi/params";
export type * from "@factory/core/kits/apisguru-apis-parliament.uk-members-v1-openapi/models";

/** 100% of the operations defined in the OpenAPI document (43 operations). */
export const SDK_ENDPOINTS = CORE_ENDPOINTS;
