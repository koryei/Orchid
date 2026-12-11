/**
 * One OpenAPI operation as a compact table row, parsed by `@factory/core`.
 *
 * The row carries only runtime data: the operationId, the HTTP method and the
 * path template. Path parameters are read from the template's `{...}`
 * placeholders and required query parameters from its `#fragment`, so a row
 * never repeats information the template already holds.
 */
export { fields, methodName, parseRow, pathNames, queryNames } from "@factory/core";

export type { Row, RouteFields } from "@factory/core";
