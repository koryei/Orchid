/**
 * Zero-dependency TypeScript SDK for the Authorized Buyers Marketplace API
 * (`apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi`).
 *
 * The client engine, the URL builder and the HTTP guards live in
 * `@factory/core`; this module supplies the endpoint table of the document
 * and wires the generated methods onto the client prototype.
 */
import {
  endpointSpecs,
  installEndpointMethods,
  type EndpointRow,
} from "@factory/core/kits/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/client";
import { ROWS } from "./rows";

export {
  AuthorizedBuyersMarketplaceClient,
  OP_PREFIX,
  createClient,
  endpointSpecs,
  installEndpointMethods,
  type CallOptions,
  type ClientOptions,
  type CommonQuery,
  type EndpointMethod,
  type FetchLike,
  type PageQuery,
  type QueryParams,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/client";

export {
  PLACEHOLDER,
  WIRE,
  buildUrl,
  buildUrlString,
  expandPath,
  pathKeys,
} from "@factory/core/kits/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/url";

export {
  ApiError,
  MAX_NESTING_DEPTH,
  MAX_PAYLOAD_BYTES,
  MAX_QUERY_VALUE_LENGTH,
  MAX_RESPONSE_BYTES,
  abortError,
  assertSafePayload,
  byteLength,
  encodePathParam,
  parseBody,
  redactSecrets,
  sanitizeHeader,
} from "@factory/core/kits/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/http";

export type { EndpointRow, EndpointSpec, PathParams, QueryValue } from "./types";

/** Every operation of the OpenAPI document, in document order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = ROWS;

/** 100% of the operations defined in the OpenAPI document (27 endpoints). */
export const SDK_ENDPOINTS = endpointSpecs(ROWS);

installEndpointMethods(ROWS);
