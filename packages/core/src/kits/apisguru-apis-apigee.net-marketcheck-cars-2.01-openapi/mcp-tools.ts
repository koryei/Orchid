import { OrchidClient } from "./client";
import { TOOL_ROWS_1 } from "./tools-part-1";
import { TOOL_ROWS_2 } from "./tools-part-2";
import { TOOL_ROWS_3 } from "./tools-part-3";
import type { ToolRow } from "./tool-row";
import { meta, tool, SERVER_NAME, SERVER_VERSION, type McpServer, type McpTool } from "./mcp-core";

/** Every table-driven MCP tool row, in OpenAPI declaration order. */
export const TOOL_ROWS: readonly ToolRow[] = [...TOOL_ROWS_1, ...TOOL_ROWS_2, ...TOOL_ROWS_3];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map((row) =>
    tool(meta(row.id, row.name, row.description), row.schema, (input: unknown) =>
      row.execute(client, input as Record<string, unknown>)
    )
  );
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
