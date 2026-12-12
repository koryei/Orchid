/**
 * Public types of the Amazon CloudFront (2020-05-31) SDK and MCP server.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of the endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Where a declared OpenAPI parameter is carried. */
export type ParamLocation = "path" | "query" | "header";

/** One declared OpenAPI parameter of an operation. */
export interface ParamSpec {
  readonly name: string;
  readonly in: ParamLocation;
  readonly required: boolean;
}

/** Full description of one OpenAPI operation. */
export interface OperationSpec extends EndpointSpec {
  readonly params: readonly ParamSpec[];
  readonly hasBody: boolean;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Supplies and refreshes the bearer token used for authorization. */
export interface TokenProvider {
  /** Returns the currently cached token, or undefined when none is cached. */
  getToken(): string | undefined;
  /** Fetches a fresh token. Never called concurrently by one client. */
  refresh(): Promise<string>;
}

/** Configuration for the CloudFront client. */
export interface CloudFrontClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  maxBodyBytes?: number;
  tokenProvider?: TokenProvider;
  signal?: AbortSignal;
}

/** Values supplied for an operation's declared parameters. */
export type ParamValues = Record<string, string | number | boolean | undefined>;

/** Arguments for the generic `call` entry point. */
export interface CallRequest {
  operationId: string;
  params?: ParamValues;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}
