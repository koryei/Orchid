import { z } from "zod";
import { OrchidClient } from "./client";
import { experimentTools } from "./mcpExperimentTools";
import { runTools } from "./mcpRunTools";
import type { McpServer, McpTool, McpToolResult } from "./mcpTypes";
import { SERVER_NAME, SERVER_VERSION } from "./schemas";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcpTypes";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...experimentTools(client), ...runTools(client)];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Zod instance used by the MCP schemas, re-exported for consumers. */
export const MCP_ZOD: typeof z = z;
