/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2020-05-31).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is one short row of the endpoint table in
 * `@factory/core`, and one generic request engine drives them all, so the SDK
 * covers the whole documented surface without hand-written methods.
 */
import { TableDrivenClient } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/client-base";
import { findOperation as findOperationIn } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/dispatch";
import {
  OPERATIONS,
  SDK_ENDPOINTS as CORE_ENDPOINTS,
  SDK_OPERATIONS as CORE_OPERATIONS,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/table";
import type {
  CloudFrontClientConfig,
  EndpointSpec,
  OperationSpec,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/types";

export { CloudFrontApiError } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/transport";
export {
  appendQuery,
  assertSafePathValue,
  expandPath,
  resolveSameOrigin,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/url";
export {
  assertSafeHeader,
  assertSafeJson,
  checkSafeJson,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/hardening";
export {
  buildOperationHeaders,
  buildOperationPath,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/dispatch";
export type {
  CallRequest,
  CloudFrontClientConfig,
  EndpointSpec,
  JsonObject,
  OperationSpec,
  ParamLocation,
  ParamSpec,
  ParamValues,
  RequestOptions,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/types";

/** Origin every request is pinned to. */
export const DEFAULT_BASE_URL = "https://cloudfront.amazonaws.com";

/** Version string of the API this SDK speaks. */
export const API_VERSION = "2020-05-31";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = CORE_ENDPOINTS;

/** The full operation table: endpoints plus declared parameters and body usage. */
export const SDK_OPERATIONS: readonly OperationSpec[] = CORE_OPERATIONS;

/** Looks up an operation by its `operationId`. */
export function findOperation(operationId: string): OperationSpec | undefined {
  return findOperationIn(operationId, SDK_OPERATIONS);
}

/** Client for the Amazon CloudFront API. */
export class CloudFrontClient extends TableDrivenClient {
  constructor(config: CloudFrontClientConfig = {}) {
    super(config, { baseUrl: DEFAULT_BASE_URL, operations: OPERATIONS });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient(config);
}
