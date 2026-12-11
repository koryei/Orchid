/** A column of a query result. */
export interface QueryColumn {
  name?: string;
  type?: string;
}

/** Properties of one usage query result page. */
export interface QueryProperties {
  /** Array of columns. */
  columns?: QueryColumn[];
  /** Array of row values, each row aligned with {@link QueryProperties.columns}. */
  rows?: unknown[][];
  nextLink?: string;
}

/** One page of usage data. */
export interface Query {
  id?: string;
  name?: string;
  type?: string;
  properties?: QueryProperties;
}

/** Result of a usage query. */
export interface QueryResult {
  /** The list of usage data. */
  value?: Query[];
}
