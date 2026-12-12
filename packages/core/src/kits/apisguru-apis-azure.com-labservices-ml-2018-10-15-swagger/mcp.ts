import { OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";
import { sanitizeRecord } from "./guard";
import {
  assertSafeEndpoint,
  SERVER_NAME,
  SERVER_VERSION,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "./mcp-schema";
import { globalUserTools } from "./tools-global";
import { labAccountTools } from "./tools-lab";
import { labResourceTools } from "./tools-lab-resources";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp-schema";
export { SERVER_NAME, SERVER_VERSION } from "./mcp-schema";

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 *
 * Every tool mirrors exactly one `(METHOD, path)` pair of the OpenAPI document.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...globalUserTools(client), ...labAccountTools(client), ...labResourceTools(client)];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map<string, McpTool>();
  for (const tool of tools) {
    assertSafeEndpoint(tool.name, tool.path);
    byName.set(tool.name, tool);
  }
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input): Promise<McpToolResult> => {
      const tool = byName.get(name);
      if (!tool) {
        return {
          content: [{ type: "text", text: `Unknown tool: ${name.replace(/[^\w.-]/g, "").slice(0, 128)}` }],
          isError: true,
        };
      }
      const safeInput =
        input !== null && typeof input === "object" && !Array.isArray(input)
          ? sanitizeRecord(input as Record<string, unknown>)
          : input;
      return tool.handler(safeInput);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Endpoint metadata of every tool, useful for parity assertions. */
export const MCP_ENDPOINTS = SDK_ENDPOINTS;

export type { ClientOptions };
