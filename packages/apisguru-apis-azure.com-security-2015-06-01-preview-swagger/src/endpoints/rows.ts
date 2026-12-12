/**
 * One row per OpenAPI operation.
 *
 * `spec` is `"<METHOD> <path template>"` and `flags` is a set of letters:
 * `o` OData (`$filter`/`$select`/`$expand`), `f` `$filter` only, `b` JSON
 * request body, `v` void response.
 */
export type Row = readonly [spec: string, operationId: string, flags: string];
