/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * One compact table row: `[method, path, operationId suffix, SDK method name]`.
 *
 * The suffix is appended to `authorizedbuyersmarketplace.buyers.` to rebuild
 * the full operationId, which keeps the table small without losing parity.
 */
export type EndpointRow = readonly [method: string, path: string, suffix: string, name: string];

/** Path parameters of a call, keyed by the `{placeholder}` name. */
export type PathParams = Readonly<Record<string, string>>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;
