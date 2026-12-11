/** HTTP method used by a Dataproc endpoint row. */
export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** One row of the endpoint table: everything needed to call an operation. */
export interface EndpointRow {
  readonly method: Method;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
}

/** Options accepted by the generic request function and by every SDK method. */
export interface RequestOptions {
  /** Values for the `{name}` placeholders of the endpoint path. */
  pathParams?: Record<string, string | number>;
  /** Query string parameters; `undefined` and `null` entries are skipped. */
  query?: Record<string, string | number | boolean | null | undefined>;
  /** Request payload, serialized as JSON unless it is already a string. */
  body?: unknown;
  /** Extra headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Signal used to cancel the in-flight request. */
  signal?: AbortSignal;
}
