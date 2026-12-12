/**
 * Zero-dependency TypeScript SDK for the httpbin.org HTTP testing service
 * (`apisguru-apis-httpbin.org-0.9.2-openapi`).
 *
 * The hardened transport, guards, endpoint table and generated method surface
 * live in the shared `@factory/core` httpbin kit so this package stays tiny.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { HttpbinClient } from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/client";
import { installRedirectMethods } from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/methods-a";
import { installRestMethods } from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/methods-b";
import type { ClientOptions } from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/types";

installRedirectMethods();
installRestMethods();

export { HttpbinClient };

export {
  SDK_ENDPOINTS,
} from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/endpoints";

export {
  AbortError,
  ApiError,
  DecodeError,
  TimeoutError,
} from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/errors";

export {
  assertNoTraversal,
  assertSafeHeader,
  assertSafeSegment,
  fillPath,
  isDangerousKey,
  redact,
  safeEntries,
} from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/guards";

export {
  assertBoundedJson,
  backoffDelay,
  decodeBody,
  parseRetryAfter,
  readText,
  sleep,
} from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/transport";

export { TokenRefresher } from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/token";

export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  Json,
  Query,
  QueryValue,
  RedirectToBody,
  RequestOptions,
  ResponseKind,
} from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/types";

/** Convenience factory mirroring `new HttpbinClient(options)`. */
export function createClient(options: ClientOptions = {}): HttpbinClient {
  return new HttpbinClient(options);
}
