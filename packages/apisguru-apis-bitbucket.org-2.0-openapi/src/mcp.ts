import type { z } from "zod";
import { OrchidClient, SDK_ENDPOINTS } from "./client";
import type { EndpointSpec } from "./client";
import {
  buildInputSchema,
  createEndpointTool,
  createEndpointTools,
  endpointToolCatalogue,
  type OperationCaller,
} from "@factory/core/endpoints";
import { buildMcpServer } from "@factory/core/mcp";
import type { McpServer, McpTool } from "@factory/core/mcp";

export { buildInputSchema };
export {
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/mcp";

export type { ClientOptions } from "./client";

/** Summary of a tool as reported by `listTools()`. */
export interface McpToolSummary {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

const SERVER_NAME = "apisguru-apis-bitbucket.org-2.0-openapi";
const SERVER_VERSION = "0.0.1";

/** Build the MCP tool for a single OpenAPI operation, bound to a client. */
export function createTool(client: OperationCaller, endpoint: EndpointSpec): McpTool {
  return createEndpointTool(client, endpoint);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OperationCaller): readonly McpTool[] {
  return createEndpointTools(client, SDK_ENDPOINTS);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OperationCaller): McpServer {
  return buildMcpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools: createMcpTools(client),
  });
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = endpointToolCatalogue(SDK_ENDPOINTS);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
