/**
 * MCP-facing hardening layer.
 *
 * The tool catalogue in `./mcp` binds one operation per OpenAPI endpoint. This
 * module wraps every tool so its input schema is first run through the bounded
 * guard in `./schemas`: `__proto__`/`constructor.prototype` keys are refused at
 * any depth, strings are length bounded and structures are depth and node
 * bounded before Zod builds an object. Handlers are wrapped as well, so a
 * rejected input never reaches the SDK client.
 */
import { OrchidClient } from "./client";
import {
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "./mcp";
import { hardenSchema } from "./schemas";

function rejected(messages: readonly string[]): McpToolResult {
  return {
    content: [{ type: "text", text: messages.join("; ") }],
    isError: true,
  };
}

/** Wrap one tool with the bounded, pollution-free input schema and handler. */
export function hardenTool(tool: McpTool): McpTool {
  const schema = hardenSchema(tool.inputSchema);
  return {
    ...tool,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return rejected(parsed.error.issues.map((issue) => issue.message));
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue whose schemas all run the bounded guard first. */
export function createHardenedMcpTools(client: OrchidClient): readonly McpTool[] {
  return createMcpTools(client).map(hardenTool);
}

/** Semantic MCP server exposing the hardened tool catalogue. */
export function createHardenedMcpServer(client: OrchidClient): McpServer {
  const server = createMcpServer(client);
  const tools = server.tools.map(hardenTool);
  return {
    name: server.name,
    version: server.version,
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
        return rejected([`Unknown tool: ${name}`]);
      }
      return found.handler(input);
    },
  };
}

/** Hardened tool catalogue of the default server instance. */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = createHardenedMcpTools(new OrchidClient());

/** Default hardened semantic MCP server instance. */
export const HARDENED_MCP_SERVER: McpServer = createHardenedMcpServer(new OrchidClient());
