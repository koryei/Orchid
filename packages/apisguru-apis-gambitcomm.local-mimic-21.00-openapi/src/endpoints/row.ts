/**
 * One row of the generated endpoint table: `[METHOD, path template, operationId]`.
 *
 * The whole SDK and MCP server are table-driven from these rows so that every
 * OpenAPI operation is described exactly once, in a compact form.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];
