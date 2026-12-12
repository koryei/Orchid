/** Public types of the DocSpring API v1 SDK. */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Anything serialisable as a JSON request body. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonArray;

/** JSON object request body. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** JSON array request body. */
export type JsonArray = readonly JsonValue[];

/** A template as returned by the list and detail endpoints. */
export interface Template {
  readonly id: string;
  readonly name?: string | null;
  readonly description?: string | null;
  readonly path?: string;
  readonly parent_folder_id?: string | null;
  readonly template_type?: string;
  readonly page_dimensions?: readonly (readonly number[])[] | null;
  readonly webhook_url?: string | null;
  readonly [key: string]: unknown;
}

/** A folder resource. */
export interface Folder {
  readonly id: string;
  readonly name: string;
  readonly parent_folder_id?: string | null;
  readonly path: string;
}

/** A submission resource. */
export interface Submission {
  readonly id: string;
  readonly state: string;
  readonly expired: boolean;
  readonly test: boolean;
  readonly template_id?: string;
  readonly [key: string]: unknown;
}

/** A combined submission resource. */
export interface CombinedSubmission {
  readonly id: string;
  readonly state: "pending" | "processed" | "error";
  readonly expired: boolean;
  readonly submission_ids: readonly string[];
  readonly [key: string]: unknown;
}

/** A submission data request resource. */
export interface SubmissionDataRequest {
  readonly id: string;
  readonly state: "pending" | "completed";
  readonly [key: string]: unknown;
}

/** One page of submissions with cursor pagination. */
export interface ListSubmissionsResponse {
  readonly submissions: readonly Submission[];
  readonly limit: number;
  readonly next_cursor: string | null;
}

/** Standard `{ status, errors }` envelope returned by mutating endpoints. */
export interface StatusResponse {
  readonly status: "success" | "error";
  readonly errors?: readonly string[];
}

/** Shape of the backoff applied by the client. */
export type RetryStrategy = "fixed" | "exponential";

/**
 * Single-flight credential source.
 *
 * `getToken` may be called concurrently; implementations must collapse
 * overlapping refreshes into one in-flight request so a burst of parallel
 * calls can never race to mint (or leak) several tokens.
 */
export interface TokenProvider {
  getToken(): Promise<string>;
}

/** Constructor options for the DocSpring client. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Username for HTTP Basic auth (API token id). */
  apiTokenId?: string;
  /** Password for HTTP Basic auth (API token secret). */
  apiTokenSecret?: string;
  /** Single-flight bearer token source (takes precedence over Basic auth). */
  authProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 20000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Backoff shape (default exponential). */
  retryStrategy?: RetryStrategy;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path parameters of one request. */
export type PathParams = Record<string, PathValue>;

/** Query parameters of one request. */
export type QueryParams = Record<string, QueryValue>;

/** JSON body of one request. */
export type RequestBody = JsonObject | JsonArray;
