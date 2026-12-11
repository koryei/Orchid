/**
 * One row per OpenAPI operation.
 *
 * Tuple layout: [HTTP method, path template, operationId, flags].
 * Flags: "b" = the operation accepts a JSON request body,
 *        "f" = the operation accepts the OData $filter query parameter.
 *
 * Keeping endpoints as data rows (instead of one handwritten method each)
 * keeps the SDK small and makes OpenAPI parity mechanical.
 */
export type EndpointRow = readonly [
  method: string,
  path: string,
  operationId: string,
  flags?: string,
];

export const BODY_FLAG = "b";
export const FILTER_FLAG = "f";

export const hasBody = (row: EndpointRow): boolean => (row[3] ?? "").includes(BODY_FLAG);

export const hasFilter = (row: EndpointRow): boolean => (row[3] ?? "").includes(FILTER_FLAG);
