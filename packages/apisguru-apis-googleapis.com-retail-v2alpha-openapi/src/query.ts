/**
 * Minimal query-string types for the Retail SDK transport.
 *
 * Values are intentionally untyped at the transport boundary because every
 * Google API method accepts a different parameter set; the typed SDK methods
 * narrow them per operation.
 */
export type QueryScalar = string | number | boolean;

/** Query value: a scalar, a repeated list of scalars, or nothing. */
export type QueryValue = QueryScalar | readonly QueryScalar[] | undefined;

/**
 * A query string map. Any object is accepted so that typed parameter
 * interfaces (which have no index signature) need no casts.
 */
export type Query = object;
