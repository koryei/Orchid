/**
 * Semantic MCP server exposing every operation of the ThreatJammer User API.
 *
 * The tool table is split over four small modules of the `@factory/core` kit;
 * the server, the strict Zod schemas and the request fan-out are built from it
 * by a loop, so no endpoint is written out by hand here.
 */
import { OrchidClient } from "./client";
import {
  createMcpServer as buildServer,
  createMcpTools as buildTools,
} from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/mcp-core";
import type { McpServer, McpTool } from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/mcp-core";
import { PART_1 } from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/tools-part-1";
import { PART_2 } from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/tools-part-2";
import { PART_3 } from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/tools-part-3";
import { PART_4 } from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/tools-part-4";
import type { ToolDefinition } from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/tool-def";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/mcp-core";

const SERVER_NAME = "apisguru-apis-threatjammer.com-1.2.27-openapi";
const SERVER_VERSION = "1.2.27";

/** Every tool row of the API, assembled from the four table parts. */
const TOOL_DEFS: readonly ToolDefinition[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return buildTools(client, TOOL_DEFS);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return buildServer(client, TOOL_DEFS, SERVER_NAME, SERVER_VERSION);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
