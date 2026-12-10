/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure Network
 * available delegations API (2018-08-01).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link NetworkClient}.
 */
import { z } from "zod";
import { DEFAULT_API_VERSION, NetworkClient } from "./client";

/** A single MCP tool exposing one network management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: NetworkClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: NetworkClient) => Promise<unknown>;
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
    handler: (args: unknown, client: NetworkClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z
  .string()
  .min(1)
  .max(128)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const location = z.string().min(1).max(128).describe("The Azure region, for example eastus or regionName");

const resourceGroupName = z.string().min(1).max(128).describe("The name of the resource group");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe(`Client API version, defaults to ${DEFAULT_API_VERSION}`);

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "available_delegations_list",
    description:
      "Gets all of the available subnet delegations for this subscription in this region.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
    inputSchema: z.object({ subscriptionId, location, apiVersion }).strict(),
    handler: (input, client) =>
      client.listAvailableDelegations({
        subscriptionId: input.subscriptionId,
        location: input.location,
        apiVersion: input.apiVersion,
      }),
  }),
  defineTool({
    name: "available_resource_group_delegations_list",
    description:
      "Gets all of the available subnet delegations for this resource group in this region.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
    inputSchema: z.object({ subscriptionId, resourceGroupName, location, apiVersion }).strict(),
    handler: (input, client) =>
      client.listResourceGroupAvailableDelegations({
        subscriptionId: input.subscriptionId,
        resourceGroupName: input.resourceGroupName,
        location: input.location,
        apiVersion: input.apiVersion,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: NetworkClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
