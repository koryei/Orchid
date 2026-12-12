/**
 * Semantic MCP server for the Azure Peering API: one strict Zod tool per
 * OpenAPI operation, built from the shared endpoint table and metadata.
 */
import { OrchidClient } from "@factory/core/kits/apisguru-apis-azure.com-peering-2020-01-01-preview-swagger/transport";
import {
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-peering-2020-01-01-preview-swagger/mcp-core";

export * from "@factory/core/kits/apisguru-apis-azure.com-peering-2020-01-01-preview-swagger/mcp-core";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new OrchidClient());
