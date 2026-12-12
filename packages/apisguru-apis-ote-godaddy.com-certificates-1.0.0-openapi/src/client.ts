/**
 * Zero-dependency TypeScript SDK for the GoDaddy Certificates API.
 *
 * The transport pipeline, the route table and the generated method surface live
 * in the shared `@factory/core` Certificates kit, so this package only wires the
 * public entry points together.
 */
import type { RouteMethods } from "@factory/core/kits/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/routes";

declare module "@factory/core/kits/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/client" {
  interface CertificatesClient extends RouteMethods {}
}

export {
  ApiError,
  CertificatesClient,
  clean,
  createClient,
  redact,
} from "@factory/core/kits/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/client";

export { DEFAULT_BASE_URL } from "@factory/core/kits/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/transport";

export {
  ROUTES,
  SDK_ENDPOINTS,
} from "@factory/core/kits/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/routes";

export type * from "./types";
