/**
 * Zero-dependency TypeScript SDK for the Apicurio Registry API v2 (2.4.x)
 * (`apisguru-apis-apicurio.local-registry-2.4.x-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The request engine, the SSRF-guarded URL builder, the operation table and
 * the hardening primitives live in the shared `@factory/core` kit, so this
 * package only declares its public surface.
 */
export {
  ApiError,
  BASE_URL,
  ARTIFACT_HEADER_KEYS,
  RegistryClientBase,
  pathParamNames,
  route,
  toHeaders,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/client-impl";
export {
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/client";
export {
  ROUTES,
  SDK_ENDPOINTS,
  type RouteRow,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/routes";
export {
  RegistryAdmin,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/operations-admin";
export {
  RegistryArtifacts,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/operations-artifacts";
export {
  RegistryVersions,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/operations-versions";
export type * from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/types";
