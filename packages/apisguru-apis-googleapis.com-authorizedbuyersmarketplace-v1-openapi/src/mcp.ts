/**
 * Semantic MCP server of the Authorized Buyers Marketplace API: one strict
 * Zod tool per OpenAPI operation. The tool plumbing lives in `@factory/core`;
 * this module only binds the document's endpoint table.
 */
import {
  AuthorizedBuyersMarketplaceClient,
  type ClientOptions,
} from "@factory/core/kits/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/client";
import {
  createMcpServer as assembleServer,
  createMcpTools as assembleTools,
  errorResult,
  textResult,
} from "@factory/core/kits/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/tools";
import { ROWS } from "./rows";

export {
  MAX_MCP_INPUT_BYTES,
  MAX_MCP_INPUT_DEPTH,
  MAX_MCP_INPUT_NODES,
  SERVER_NAME,
  SERVER_VERSION,
  assertInputBudget,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/mcp";

export { errorResult, textResult };

/** Build the MCP tool catalogue of this document over a client. */
export function createMcpTools(client: AuthorizedBuyersMarketplaceClient) {
  return assembleTools(client, ROWS);
}

/** Build the semantic MCP server of this document over a client. */
export function createMcpServer(client: AuthorizedBuyersMarketplaceClient) {
  return assembleServer(client, ROWS);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = assembleTools(new AuthorizedBuyersMarketplaceClient(), ROWS);

/** Default semantic MCP server instance. */
export const MCP_SERVER = assembleServer(new AuthorizedBuyersMarketplaceClient(), ROWS);

export type { ClientOptions };
