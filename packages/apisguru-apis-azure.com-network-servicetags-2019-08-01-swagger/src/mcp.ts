/**
 * Semantic MCP server for the Azure Network service tags API
 * (Microsoft.Network, api-version 2019-08-01).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { createClient, ServiceTagsClient, type ClientOptions, type ServiceTagsListResult } from "./client";

export const listServiceTagsInputSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("The Azure subscription credentials which uniquely identify the subscription."),
    location: z
      .string()
      .min(1)
      .describe("The location used as a reference for version (not as a filter based on location)."),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version. Defaults to 2019-08-01."),
  })
  .strict();

export type ListServiceTagsInput = z.infer<typeof listServiceTagsInputSchema>;

export interface McpTextContent {
  type: "text";
  text: string;
}

export interface McpToolResult {
  content: McpTextContent[];
  structuredContent?: ServiceTagsListResult;
  isError?: boolean;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: typeof listServiceTagsInputSchema;
  handler: (input: ListServiceTagsInput) => Promise<McpToolResult>;
}

const LIST_SERVICE_TAGS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/serviceTags";

function toErrorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: "text", text: `Error: ${message}` }], isError: true };
}

export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  const client: ServiceTagsClient = createClient(options);

  const listServiceTags: McpTool = {
    name: "service_tags_list",
    description:
      "Gets a list of service tag information resources. ServiceTags_List (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/serviceTags).",
    method: "GET",
    path: LIST_SERVICE_TAGS_PATH,
    inputSchema: listServiceTagsInputSchema,
    handler: async (input: ListServiceTagsInput): Promise<McpToolResult> => {
      try {
        const parsed = listServiceTagsInputSchema.parse(input);
        const result = await client.listServiceTags(parsed);
        return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
      } catch (error) {
        return toErrorResult(error);
      }
    },
  };

  return [listServiceTags];
}

export const MCP_TOOLS: McpTool[] = createMcpTools();

export const MCP_SERVER_NAME = "azure-network-servicetags";

export const MCP_SERVER_INFO = {
  name: MCP_SERVER_NAME,
  version: "2019-08-01",
  description: "Semantic MCP server for the Microsoft Azure Network service tags API.",
} as const;

export interface McpServer {
  info: typeof MCP_SERVER_INFO;
  tools: McpTool[];
  callTool: (name: string, input: ListServiceTagsInput) => Promise<McpToolResult>;
}

export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createMcpTools(options);
  return {
    info: MCP_SERVER_INFO,
    tools,
    callTool: async (name: string, input: ListServiceTagsInput): Promise<McpToolResult> => {
      const tool = tools.find((candidate) => candidate.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Error: unknown tool "${name}"` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
