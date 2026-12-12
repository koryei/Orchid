/**
 * Shared value types for the Cloud Healthcare SDK and MCP server.
 *
 * They live in `@factory/core` so the package only keeps its endpoint table
 * and the thin, API-specific method wrappers.
 */

export type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
export type JsonObject = { readonly [k: string]: Json };
export type RequestBody = { readonly [k: string]: unknown };
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type QueryValue = string | number | boolean | undefined | null | readonly (string | number)[];
export type QueryParams = { readonly [k: string]: QueryValue };
export type PathParams = { readonly [k: string]: string };
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** One OpenAPI operation: HTTP method, path template and operation id. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters every Cloud Healthcare operation accepts. */
export interface StandardQuery {
  readonly [k: string]: QueryValue;
}

/** Per-operation query parameters merged with the standard envelope. */
export type Opts<T> = T & StandardQuery;

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [k: string]: string };
  readonly signal?: AbortSignal;
}

/** Context handed to a {@link TokenRefresher} when an access token is rejected. */
export interface RefreshContext {
  readonly token?: string;
  readonly status: number;
  readonly attempt: number;
}

/** Obtains a fresh OAuth access token, shared by all concurrent 401 responses. */
export type TokenRefresher = (context: RefreshContext) => Promise<string> | string;

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly token?: string;
  readonly refreshToken?: TokenRefresher;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [k: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: Json;

  constructor(message: string, status: number, body: Json) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Envelope for a long-running operation. */
export type OperationResult = JsonObject;
/** Google RPC status. */
export type Status = JsonObject;
/** Arbitrary HTTP payload used by FHIR and DICOMweb calls. */
export type HttpBody = JsonObject;
/** An HL7v2 message. */
export type Message = JsonObject;
/** An IAM policy document. */
export type Policy = JsonObject;
/** A consent resource revision. */
export type ConsentResource = JsonObject;
/** Storage information for a DICOM resource. */
export type StorageInfo = JsonObject;
/** A paginated collection response. */
export type ListResponse = JsonObject & { readonly nextPageToken?: string };
/** Result of a consent data-access check. */
export type CheckDataAccessResult = JsonObject & { readonly consented?: boolean };
