/**
 * Shared transport and payload types for the Veteran Confirmation SDK
 * (`apisguru-apis-va.gov-confirmation-0.0.1-openapi`).
 *
 * Everything here is Web Standards only: `fetch`, `URL`, `Headers`,
 * `AbortController` and `AbortSignal`.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted in a JSON request body. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Per-call options. */
export interface RequestOptions {
  /** Caller owned abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Constructor options for `VeteranConfirmationClient`. */
export interface ClientOptions {
  /**
   * API root, defaults to the first server of the OpenAPI document:
   * `https://sandbox-api.va.gov/services/veteran_confirmation/v0`.
   */
  baseUrl?: string;
  /** API token sent in the `apikey` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Gender accepted by the Veteran Confirmation API. */
export type VeteranGender = "M" | "F";

/** Veteran status verdict returned by the API. */
export type VeteranStatus = "confirmed" | "not confirmed";

/** Attributes required to retrieve a Veteran's status (`VeteranStatusRequest`). */
export interface VeteranStatusRequest {
  /** Social Security Number with or without dashes. */
  ssn: string;
  first_name: string;
  last_name: string;
  /** Birth date in any valid ISO8601 format. */
  birth_date: string;
  middle_name?: string;
  gender?: VeteranGender;
}

/** Veteran status confirmation for an individual (`VeteranStatusConfirmation`). */
export interface VeteranStatusConfirmation {
  veteran_status?: VeteranStatus;
}

/** A single entry of the API error envelope (`APIError.errors[]`). */
export interface ApiErrorDetail {
  code?: string;
  detail?: string;
  status?: string;
  title?: string;
}

/** API invocation or processing error (`APIError`). */
export interface ApiErrorBody {
  errors?: ApiErrorDetail[];
}

/** API Platform authorization error (`AuthorizationError`). */
export interface AuthorizationErrorBody {
  message?: string;
}
