/** Row shape of the compact OpenAPI operation table. */
export interface OperationRow {
  /** HTTP method, e.g. `GET`. */
  readonly m: string;
  /** Path template, e.g. `/topics/{topicName}`. */
  readonly p: string;
  /** OpenAPI operation id, e.g. `Topics_Get`. */
  readonly o: string;
  /** True when the operation accepts a JSON request body. */
  readonly b: boolean;
  /** Path parameter names in template order. */
  readonly k: readonly string[];
}

type Callable = (...args: unknown[]) => Promise<unknown>;

interface PathParams {
  [key: string]: string;
}

interface RequestOptions {
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  signal?: AbortSignal;
}

interface Dispatcher {
  request<T = unknown>(
    method: string,
    path: string,
    params?: PathParams,
    options?: RequestOptions
  ): Promise<T>;
}

/** `Topics_Get` -> `topicsGet`, `EventSubscriptions_Get` -> `eventSubscriptionsGet`. */
export function camel(id: string): string {
  return id
    .split("_")
    .map((part, index) =>
      index === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part.charAt(0).toUpperCase() + part.slice(1)
    )
    .join("");
}

/**
 * Install one typed method per operation row on the client prototype.
 *
 * Each method forwards path parameters positionally, then an optional JSON
 * body (only for rows flagged `B`) and finally the per-call options.
 */
export function installOperations(rows: readonly OperationRow[], target: object): void {
  const methods = target as Record<string, Callable>;
  for (const row of rows) {
    methods[camel(row.o)] = function (this: Dispatcher, ...args: unknown[]): Promise<unknown> {
      const params: PathParams = {};
      row.k.forEach((key, index) => {
        params[key] = args[index] as string;
      });
      const rest = args.slice(row.k.length);
      const options = (rest[row.b ? 1 : 0] ?? {}) as RequestOptions;
      return this.request(row.m, row.p, params, row.b ? { ...options, body: rest[0] } : options);
    };
  }
}
