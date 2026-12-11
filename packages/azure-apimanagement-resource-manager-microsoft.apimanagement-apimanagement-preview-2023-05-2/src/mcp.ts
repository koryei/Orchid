/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management Groups API (2023-05-01-preview).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementGroupsClient}.
 */
import { z } from "zod";
import { ApiManagementGroupsClient } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementGroupsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementGroupsClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ApiManagementGroupsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const serviceName = z.string().min(1).max(64).describe("API Management service instance name");
const resourceGroupName = z.string().min(1).max(90).describe("Azure resource group name");
const groupId = z
  .string()
  .min(1)
  .max(256)
  .describe("Group identifier. System groups are 1 (administrators), 2 (developers), 3 (guests)");
const userId = z.string().min(1).max(256).describe("Developer portal user identifier");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, sent as the mandatory If-Match precondition header");

const listOptions = {
  filter: z.string().optional().describe("OData filter, e.g. \"name eq 'developers'\" or \"startswith(displayName,'adm')\""),
  top: z.number().int().positive().optional().describe("Maximum number of entries to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
};

const groupProperties = {
  displayName: z.string().min(1).max(300).describe("Human readable group name"),
  description: z.string().optional().describe("Free-form group description"),
  type: z.enum(["custom", "system", "external"]).optional().describe("Group type"),
  externalId: z.string().optional().describe("Identifier of an external group in a directory provider, e.g. an AAD group id"),
};

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_groups",
    description: "Lists the groups defined within an API Management service instance, with OData filtering and paging.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups",
    inputSchema: z
      .object({
        resourceGroupName,
        serviceName,
        ...listOptions,
      })
      .strict(),
    handler: (input, client) =>
      client.listGroups(input.resourceGroupName, input.serviceName, {
        filter: input.filter,
        top: input.top,
        skip: input.skip,
      }),
  }),
  defineTool({
    name: "get_group",
    description: "Gets the details of a group specified by its identifier.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: z.object({ resourceGroupName, serviceName, groupId }).strict(),
    handler: (input, client) => client.getGroup(input.resourceGroupName, input.serviceName, input.groupId),
  }),
  defineTool({
    name: "get_group_entity_tag",
    description: "Gets the entity state (ETag) version of a group, useful for conditional updates.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: z.object({ resourceGroupName, serviceName, groupId }).strict(),
    handler: (input, client) => client.getGroupEntityTag(input.resourceGroupName, input.serviceName, input.groupId),
  }),
  defineTool({
    name: "create_or_update_group",
    description: "Creates or updates a custom, external or system group in an API Management service.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: z
      .object({
        resourceGroupName,
        serviceName,
        groupId,
        ifMatch: ifMatch.optional(),
        body: z.object({ properties: z.object(groupProperties).strict() }).strict(),
      })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdateGroup(
        input.resourceGroupName,
        input.serviceName,
        input.groupId,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "update_group",
    description: "Updates the details of an existing group. Requires the current ETag.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: z
      .object({
        resourceGroupName,
        serviceName,
        groupId,
        ifMatch,
        body: z.object({ properties: z.object(groupProperties).partial().strict().optional() }).strict(),
      })
      .strict(),
    handler: (input, client) =>
      client.updateGroup(
        input.resourceGroupName,
        input.serviceName,
        input.groupId,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "delete_group",
    description: "Deletes a specific group of the API Management service instance. Requires the current ETag.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: z.object({ resourceGroupName, serviceName, groupId, ifMatch }).strict(),
    handler: (input, client) =>
      client.deleteGroup(input.resourceGroupName, input.serviceName, input.groupId, input.ifMatch),
  }),
  defineTool({
    name: "list_group_users",
    description: "Lists the developer portal users associated with a group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users",
    inputSchema: z
      .object({
        resourceGroupName,
        serviceName,
        groupId,
        ...listOptions,
      })
      .strict(),
    handler: (input, client) =>
      client.listGroupUsers(input.resourceGroupName, input.serviceName, input.groupId, {
        filter: input.filter,
        top: input.top,
        skip: input.skip,
      }),
  }),
  defineTool({
    name: "check_group_user_exists",
    description: "Checks that a user entity is associated with a group entity.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    inputSchema: z.object({ resourceGroupName, serviceName, groupId, userId }).strict(),
    handler: (input, client) =>
      client.checkGroupUserExists(input.resourceGroupName, input.serviceName, input.groupId, input.userId),
  }),
  defineTool({
    name: "add_group_user",
    description: "Adds an existing user to an existing group.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    inputSchema: z.object({ resourceGroupName, serviceName, groupId, userId }).strict(),
    handler: (input, client) =>
      client.addGroupUser(input.resourceGroupName, input.serviceName, input.groupId, input.userId),
  }),
  defineTool({
    name: "remove_group_user",
    description: "Removes an existing user from an existing group.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    inputSchema: z.object({ resourceGroupName, serviceName, groupId, userId }).strict(),
    handler: (input, client) =>
      client.removeGroupUser(input.resourceGroupName, input.serviceName, input.groupId, input.userId),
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
  client: ApiManagementGroupsClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
