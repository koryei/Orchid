import { inspectJson, scrubSecrets } from "./guard";
import { MCP_SERVER, type McpServer, type McpTool, type McpToolResult } from "./mcp";

/**
 * Defensive envelope around a semantic MCP server.
 *
 * Every tool call is structurally inspected *before* the Zod schema sees it
 * (so hostile deep nesting, oversized strings and `__proto__` /
 * `constructor.prototype` keys are refused instead of being parsed), and every
 * textual result is scrubbed of bearer tokens and labelled secrets.
 */

function refusal(reason: string): McpToolResult {
  return { content: [{ type: "text", text: `Rejected input: ${reason}` }], isError: true };
}

function scrubResult(result: McpToolResult): McpToolResult {
  return {
    content: result.content.map((block) => ({ type: "text" as const, text: scrubSecrets(block.text) })),
    isError: result.isError,
  };
}

function hardenTool(tool: McpTool): McpTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const inspection = inspectJson(input);
      if (!inspection.ok) {
        return refusal(inspection.reason ?? "unsafe input");
      }
      return scrubResult(await tool.handler(input));
    },
  };
}

/** Wrap a server so every tool call is guarded and every result is scrubbed. */
export function hardenServer(server: McpServer): McpServer {
  const tools = server.tools.map(hardenTool);
  return {
    name: server.name,
    version: server.version,
    tools,
    listTools: () => server.listTools(),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${scrubSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Guarded variant of {@link MCP_SERVER}. */
export const HARDENED_MCP_SERVER: McpServer = hardenServer(MCP_SERVER);
