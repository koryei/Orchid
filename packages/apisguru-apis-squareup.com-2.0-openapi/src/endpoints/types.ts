/**
 * Compact endpoint row: `[METHOD, pathTemplate, operationId]`.
 *
 * The whole SDK and MCP server are table-driven from these rows so that every
 * `(METHOD, path)` pair of the OpenAPI document is represented exactly once,
 * without hand-written per-endpoint code.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];
