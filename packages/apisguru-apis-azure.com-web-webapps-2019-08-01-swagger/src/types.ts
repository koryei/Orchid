/**
 * Shared types for the Azure App Service Web Apps SDK.
 *
 * Everything here is erasable TypeScript: no runtime dependencies and no
 * Node.js specific APIs, so the SDK runs on any Web Standards host.
 */

/** Primitive JSON value. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON value returned by the Azure Resource Manager API. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Value accepted for a query string parameter. */
export type QueryValue = string | number | boolean | undefined;

/** Path parameter value (always serialised as a string). */
export type PathValue = string | number;

/** Per-request options accepted by every SDK operation. */
export interface RequestOptions {
  /** Values for the `{...}` template segments of the operation path. */
  readonly pathParams?: Readonly<Record<string, PathValue>>;
  /** Query string parameters (the `api-version` parameter is added automatically). */
  readonly query?: Readonly<Record<string, QueryValue>>;
  /** Request body, serialised as JSON unless it is already a string. */
  readonly body?: unknown;
  /** Extra headers merged into the request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller supplied cancellation signal. */
  readonly signal?: AbortSignal;
  /**
   * Overrides the `api-version` query parameter for this call.
   * Pass `null` to omit it entirely.
   */
  readonly apiVersion?: string | null;
  /** When true the raw response text is returned instead of a parsed body. */
  readonly raw?: boolean;
}

/** Fully resolved HTTP response returned by {@link WebAppsClient.send}. */
export interface WebAppsResponse<T> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}
