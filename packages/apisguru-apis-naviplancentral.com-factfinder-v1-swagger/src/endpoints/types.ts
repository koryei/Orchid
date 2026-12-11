/**
 * Short endpoint rows for the NaviPlan Fact Finder API.
 *
 * A row is `[METHOD, path, operationId]`. The SDK, the MCP server and the
 * tests are all generated from these tables so no operation is typed twice.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];
