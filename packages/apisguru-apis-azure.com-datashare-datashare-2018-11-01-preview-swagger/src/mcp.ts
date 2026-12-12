/**
 * Semantic MCP server of the DataShare SDK: one tool per OpenAPI operation,
 * generated from the shared route table with strict Zod input schemas.
 */
import {
  createGuardedMcpServer,
  createGuardedMcpTools,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/mcp-impl";
import { OrchidClient } from "@factory/core/kits/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/client-impl";

export {
  createGuardedMcpServer,
  createGuardedMcpTools,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/mcp-impl";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new OrchidClient());

/** Hardened tool catalogue rejecting oversized or polluted input. */
export const GUARDED_MCP_TOOLS = createGuardedMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new OrchidClient());

/** Hardened semantic MCP server instance. */
export const GUARDED_MCP_SERVER = createGuardedMcpServer(new OrchidClient());
