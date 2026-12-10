/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arguments accepted by every operation invocation. */
export interface RequestArgs {
  /** Values for the `{placeholders}` of the operation path. */
  path?: Record<string, string | number>;
  /** Query-string parameters (required ones are validated). */
  query?: Record<string, QueryValue>;
  /** JSON request body for operations that accept one. */
  body?: unknown;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Typed facade: invoke any operation id as `client.api(operationId, args, options)`. */
export type Api = (operationId: string, args?: RequestArgs, options?: RequestOptions) => Promise<unknown>;
