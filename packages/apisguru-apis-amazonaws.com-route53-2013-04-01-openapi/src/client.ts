/**
 * Zero-dependency TypeScript SDK for the Amazon Route 53 API (2013-04-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport driven by a single compact route table, so each OpenAPI path and
 * operation id is stored exactly once.
 */
import {
  DEFAULT_BASE_URL,
  Route53ApiError,
  Route53ClientBase,
  toEndpoints,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/transport";
import type {
  EndpointSpec,
  Route53ClientConfig,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/transport";
import type { RequestOptions } from "@factory/core/kits/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/methods";
import type { Route53Methods } from "@factory/core/kits/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/methods";
import { ROWS } from "./endpoints";

export * from "./types";

export { DEFAULT_BASE_URL, Route53ApiError };
export type { EndpointSpec, RequestOptions, Route53ClientConfig };

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = toEndpoints(ROWS);

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Amazon Route 53 API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in the shared base class, and one thin method per route is
 * installed from {@link ROWS}.
 */
export class Route53Client extends Route53ClientBase {
  constructor(config: Route53ClientConfig = {}) {
    super(config, ROWS);
  }
}

/** The typed operation surface installed by the route table. */
export interface Route53Client extends Route53Methods {}

/** Creates a client with the given configuration. */
export function createClient(config: Route53ClientConfig = {}): Route53Client {
  return new Route53Client(config);
}
