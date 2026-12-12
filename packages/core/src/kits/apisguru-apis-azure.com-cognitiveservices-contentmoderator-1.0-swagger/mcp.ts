/**
 * Semantic MCP server of the Azure Content Moderator API: one strict
 * Zod-validated tool per OpenAPI operation, assembled from the two halves of
 * the tool catalogue.
 */
import type { z } from "zod";
import { OrchidClient } from "./client";
import { createSurfaceTools } from "./mcp-tools";
import { createReviewTools } from "./mcp-tools-2";
import { redactMessage, type McpTool, type McpToolResult } from "./mcp-kit";

/** Semantic MCP server exposing every operation of Content Moderator. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger";
const SERVER_VERSION = "0.0.1";

/** Builds the full tool catalogue bound to one SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [...createSurfaceTools(client), ...createReviewTools(client)];
}

/** Builds a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactMessage(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
