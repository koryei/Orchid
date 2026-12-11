/**
 * Public surface of the Increase API SDK and MCP server.
 */
export {
  ApiError,
  IncreaseClient,
  SDK_ENDPOINTS,
  TokenSource,
  assertSafeHeader,
  assertSafeKey,
  buildUrl,
  createClient,
  encodePathSegment,
  sanitizeJson,
  type Account,
  type AccountTransfer,
  type AchTransfer,
  type Card,
  type ClientConfig,
  type EndpointSpec,
  type FetchLike,
  type HeaderMap,
  type HttpMethod,
  type Json,
  type ListPage,
  type PathParams,
  type QueryParams,
  type QueryValue,
  type RequestOptions,
  type Resource,
  type Transaction,
  type WireTransfer,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools, type McpTool, type McpToolContext } from "./mcp.js";

export { ROWS, TABLE, decode, operationId, paramKeys, type Row } from "./endpoints/index.js";
