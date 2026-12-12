/**
 * Zero-dependency TypeScript SDK for the Twilio Trusthub REST API.
 *
 * Built exclusively on Web Standards (`fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController`), so it runs unchanged in browsers, Bun, Deno
 * and Node 18+. The whole SDK is one endpoint table plus the shared, generic
 * engine in `@factory/core`: `SDK_ENDPOINTS`, the client methods and the MCP
 * tool registry all iterate the same rows.
 */
import {
  TrusthubClientBase,
  createClientFrom,
  defineTrusthubClient,
  type ClientConfig,
  type ClientCore,
  type ClientMethod,
  type EndpointSpec,
  type MethodName,
  type ResourceResult,
} from "@factory/core/trusthub-sdk";
import { ENDPOINT_ROWS } from "./endpoints.js";

export * from "./types.js";
export { ENDPOINT_ROWS } from "./endpoints.js";

export {
  ApiError,
  buildUrl,
  encodeForm,
  pathParamNames,
  optionsFor,
  wireName,
  methodName,
} from "@factory/core/trusthub-sdk";

export type {
  ClientConfig,
  ClientCore,
  ClientMethod,
  EndpointRowShape,
  EndpointSpec,
  FetchLike,
  FormBody,
  FormValue,
  HttpMethod,
  JsonValue,
  MethodName,
  Page,
  PageOptions,
  ParamKind,
  QueryParams,
  RequestOptions,
  Resource,
  ResourceResult,
} from "@factory/core/trusthub-sdk";

/** One row of {@link ENDPOINT_ROWS}. */
export type EndpointRow = (typeof ENDPOINT_ROWS)[number];

/** Operation ids declared by {@link ENDPOINT_ROWS}. */
export type OperationId = EndpointRow[2];

/** Every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://trusthub.twilio.com";

/** The Trusthub client: the request pipeline plus one method per operation. */
export type TrusthubClient = ClientCore & { readonly [K in OperationId as MethodName<K>]: ClientMethod };

/** The Trusthub client class: a constructor and the full generated surface. */
export interface TrusthubClientClass {
  new (config?: ClientConfig): TrusthubClient;
}

/** Constructor of {@link TrusthubClient}. */
export const TrusthubClient: TrusthubClientClass = defineTrusthubClient(
  ENDPOINT_ROWS,
  DEFAULT_BASE_URL
) as unknown as TrusthubClientClass;

export { TrusthubClientBase };

/** Create a {@link TrusthubClient}. */
export function createClient(config: ClientConfig = {}): TrusthubClient {
  return createClientFrom(TrusthubClient, config) as unknown as TrusthubClient;
}

/** Report the first problem of a free-form JSON payload, if any. */
export { inspectJson as validateJsonPayload } from "@factory/core/trusthub-security";

/** Decoded payload returned by an API call. */
export type TrusthubResult = ResourceResult;
