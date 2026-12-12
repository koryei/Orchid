/**
 * Semantic MCP server for the Twilio Trusthub v1 REST API.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link TrusthubClient}. The
 * registry is generated from {@link ENDPOINT_ROWS}, so path parameter schemas
 * come straight from each row's path template and no tool is typed by hand.
 */
import { z } from "zod";
import {
  buildTrusthubTools,
  callTool as callRegisteredTool,
  createToolContext as createContext,
  listTools as listRegisteredTools,
  type ClientConfig,
  type McpClient,
  type McpTool,
  type McpToolContext,
} from "@factory/core/trusthub-mcp";
import { ENDPOINT_ROWS } from "./endpoints.js";
import { TrusthubClient } from "./client.js";

export type { McpClient, McpTool, McpToolContext } from "@factory/core/trusthub-mcp";

const pageShape = {
  pageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page. Default 50, maximum 1000."),
  page: z.number().int().min(0).optional().describe("The page index. This value is simply for client state."),
  pageToken: z.string().max(1024).optional().describe("The page token, provided by the API."),
};

const listFilterShape = {
  status: z.string().max(64).optional().describe("Only return resources with the given verification status."),
  friendlyName: z.string().max(256).optional().describe("The string that you assigned to describe the resource."),
  policySid: z.string().max(64).optional().describe("The unique string of a policy associated with the resource."),
  channelEndpointSid: z.string().max(64).optional().describe("The SID of a channel endpoint."),
  channelEndpointSids: z.string().max(2048).optional().describe("Comma separated list of channel endpoint SIDs."),
};

/** Every OpenAPI operation as one MCP tool with a real handler. */
export const MCP_TOOLS: readonly McpTool[] = buildTrusthubTools(ENDPOINT_ROWS, "trusthub", {
  list: { ...listFilterShape, ...pageShape },
});

/** Create a tool context backed by a fresh {@link TrusthubClient}. */
export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return createContext<McpClient>(TrusthubClient, config);
}

/** Invoke a registered MCP tool by name. */
export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  return callRegisteredTool(MCP_TOOLS, name, input, context);
}

/** List the registered tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return listRegisteredTools(MCP_TOOLS);
}
