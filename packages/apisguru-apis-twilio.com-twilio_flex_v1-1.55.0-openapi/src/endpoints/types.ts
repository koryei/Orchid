/**
 * One row of the endpoint table: `[HTTP method, OpenAPI path template, operationId]`.
 * The table is the single source of truth for both the SDK manifest and the MCP tools.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];
