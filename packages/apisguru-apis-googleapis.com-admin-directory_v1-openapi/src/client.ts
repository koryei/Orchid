/**
 * Zero-dependency TypeScript SDK for the Google Admin SDK Directory API v1.
 *
 * The request transport, the operation surface, the endpoint manifest and the
 * public types are implemented once in the shared `@factory/core` Directory
 * kit so several packages can reuse them; this module is the package's public
 * entry point onto that kit.
 */
export { DirectoryApiError, buildUrl } from "@factory/core/kits/apisguru-apis-googleapis.com-admin-directory_v1-openapi/client";
export type {
  DirectoryClientOptions,
  PathParams,
  QueryParams,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
} from "@factory/core/kits/apisguru-apis-googleapis.com-admin-directory_v1-openapi/client";
export { DirectoryClient } from "@factory/core/kits/apisguru-apis-googleapis.com-admin-directory_v1-openapi/operations";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-googleapis.com-admin-directory_v1-openapi/routes";
