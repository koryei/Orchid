/** Value accepted as a single query-string parameter. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter; arrays repeat the parameter. */
export type QueryValue = QueryScalar | readonly QueryScalar[] | null | undefined;
