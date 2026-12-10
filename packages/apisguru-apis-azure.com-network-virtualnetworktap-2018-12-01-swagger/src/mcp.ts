/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure Network
 * Virtual Network Tap API (2018-12-01).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link VirtualNetworkTapClient}.
 */
import { z } from "zod";
import { VirtualNetworkTapClient } from "./client";
import type { TagsObject, VirtualNetworkTap } from "./types";

/** A single MCP tool exposing one Azure Resource Manager operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: VirtualNetworkTapClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: VirtualNetworkTapClient) => Promise<unknown>;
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
    handler: (args: unknown, client: VirtualNetworkTapClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier (GUID)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()+]+$/, "Invalid Azure resource group name")
  .describe("Name of the resource group");
const tapName = z.string().min(1).max(80).describe("Name of the virtual network tap");
const apiVersion = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("ARM api-version override, defaults to 2018-12-01");

const subResourceSchema = z
  .object({ id: z.string().min(1).max(1024).optional() })
  .strict()
  .describe("Reference to an Azure sub-resource by ID");

const propertiesSchema = z
  .object({
    destinationLoadBalancerFrontEndIPConfiguration: subResourceSchema.optional(),
    destinationNetworkInterfaceIPConfiguration: subResourceSchema.optional(),
    destinationPort: z.number().int().min(0).max(65535).optional(),
  })
  .strict()
  .describe("Writable Virtual Network Tap properties");

const virtualNetworkTapSchema: z.ZodType<VirtualNetworkTap> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({ tags: z.record(z.string(), z.string()).optional() })
  .strict()
  .describe("Tags object for patch operations");

const subscriptionScopeFields = { subscriptionId, apiVersion };
const resourceGroupScopeFields = { ...subscriptionScopeFields, resourceGroupName };
const tapScopeFields = { ...resourceGroupScopeFields, tapName };

const listAllPath = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworkTaps";
const listByResourceGroupPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps";
const tapPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkTaps/{tapName}";

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "virtual_network_taps_list_all",
    description:
      "Lists every Virtual Network Tap in an Azure subscription, following the ARM paged envelope (value + nextLink).",
    method: "GET",
    path: listAllPath,
    inputSchema: z.object(subscriptionScopeFields).strict(),
    handler: (input, client) => client.listAll(input),
  }),
  defineTool({
    name: "virtual_network_taps_list_by_resource_group",
    description: "Lists every Virtual Network Tap inside one Azure resource group.",
    method: "GET",
    path: listByResourceGroupPath,
    inputSchema: z.object(resourceGroupScopeFields).strict(),
    handler: (input, client) => client.listByResourceGroup(input),
  }),
  defineTool({
    name: "virtual_network_taps_get",
    description: "Gets information about the specified Virtual Network Tap.",
    method: "GET",
    path: tapPath,
    inputSchema: z.object(tapScopeFields).strict(),
    handler: (input, client) => client.get(input),
  }),
  defineTool({
    name: "virtual_network_taps_create_or_update",
    description: "Creates or updates a Virtual Network Tap (long-running ARM PUT).",
    method: "PUT",
    path: tapPath,
    inputSchema: z.object({ ...tapScopeFields, body: virtualNetworkTapSchema }).strict(),
    handler: (input, client) => client.createOrUpdate(input, input.body),
  }),
  defineTool({
    name: "virtual_network_taps_update_tags",
    description: "Updates the tags of an existing Virtual Network Tap.",
    method: "PATCH",
    path: tapPath,
    inputSchema: z.object({ ...tapScopeFields, body: tagsObjectSchema }).strict(),
    handler: (input, client) => client.updateTags(input, input.body),
  }),
  defineTool({
    name: "virtual_network_taps_delete",
    description: "Deletes the specified Virtual Network Tap (long-running ARM DELETE).",
    method: "DELETE",
    path: tapPath,
    inputSchema: z.object(tapScopeFields).strict(),
    handler: (input, client) => client.delete(input),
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
  client: VirtualNetworkTapClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
