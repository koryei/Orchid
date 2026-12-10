/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A raw operation invocation. */
export interface OperationRequest {
  /** Values for the `{placeholder}` segments of the path template. */
  pathParams?: object;
  /** Extra query parameters (`api-version` defaults to the client value). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers (`undefined` values are dropped). */
  headers?: Record<string, string | undefined>;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}
