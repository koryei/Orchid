/** One OpenAPI operation expressed as a compact table row. */
export type EndpointRow = readonly [method: string, path: string];

/** Value accepted for a templated path parameter or query parameter. */
export type ParamValue = string | number;
