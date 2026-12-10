/**
 * Semantic MCP (Model Context Protocol) server surface for the Microsoft
 * Azure Network Service Community API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AzureServiceCommunityClient}.
 */
import { z } from "zod";
import { AzureServiceCommunityClient } from "./client";

/** A single MCP tool exposing one Azure Network operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AzureServiceCommunityClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AzureServiceCommunityClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: AzureServiceCommunityClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** Azure subscription identifier (GUID, but opaque to the API). */
const subscriptionId = z
  .string()
  .min(1)
  .max(128)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

/** ARM `api-version` query parameter. */
const apiVersion = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version for the Azure Resource Manager request, e.g. 2018-06-01.");

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_bgp_service_communities",
    description:
      "Gets all the available bgp service communities for an Azure subscription, including each community's service group, supported region and prefixes.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
    inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
    handler: (input, client) =>
      client.listBgpServiceCommunities(input.subscriptionId, { apiVersion: input.apiVersion }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: AzureServiceCommunityClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
