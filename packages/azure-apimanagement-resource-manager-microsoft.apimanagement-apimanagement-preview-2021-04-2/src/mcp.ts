/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management Group API (2021-04-01-preview).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ApiManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).max(90).describe("Azure resource group name");
const serviceName = z.string().min(1).max(50).describe("API Management service instance name");
const groupId = z.string().min(1).max(80).describe("Group identifier, unique within the service instance");
const userId = z.string().min(1).max(80).describe("User identifier, unique within the service instance");
const ifMatch = z.string().min(1).describe("ETag of the entity, required for update and delete");

const listQuery = {
  filter: z.string().optional().describe("OData filter expression, e.g. name eq 'developers'"),
  top: z.number().int().positive().optional().describe("Maximum number of records to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
};

const groupProperties = {
  displayName: z.string().min(1).max(300).describe("Group name visible to developers"),
  description: z.string().max(1000).optional().describe("Group description"),
  externalId: z.string().max(300).optional().describe("Identifier of the external AAD group"),
  type: z.enum(["custom", "system", "external"]).optional().describe("Group type discriminator"),
};

const groupCreateSchema = z.object({ properties: z.object(groupProperties).strict() }).strict();

const groupUpdateSchema = z
  .object({
    properties: z
      .object({
        displayName: groupProperties.displayName.optional(),
        description: groupProperties.description,
        externalId: groupProperties.externalId,
        type: groupProperties.type,
      })
      .strict(),
  })
  .strict();

const scopeSchema = z.object({ subscriptionId, resourceGroupName, serviceName }).strict();

const groupScopeSchema = z.object({ subscriptionId, resourceGroupName, serviceName, groupId }).strict();

const groupUserScopeSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, groupId, userId })
  .strict();

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "group_list_by_service",
    description: "Lists a collection of groups defined within an API Management service instance.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups",
    inputSchema: scopeSchema.extend(listQuery).strict(),
    handler: (input, client) =>
      client.listGroups(input.subscriptionId, input.resourceGroupName, input.serviceName, {
        filter: input.filter,
        top: input.top,
        skip: input.skip,
      }),
  }),
  defineTool({
    name: "group_get_entity_tag",
    description: "Gets the entity state (ETag) version of a group specified by its identifier.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: groupScopeSchema,
    handler: (input, client) =>
      client.getGroupEntityTag(input.subscriptionId, input.resourceGroupName, input.serviceName, input.groupId),
  }),
  defineTool({
    name: "group_get",
    description: "Gets the details of the group specified by its identifier.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: groupScopeSchema,
    handler: (input, client) =>
      client.getGroup(input.subscriptionId, input.resourceGroupName, input.serviceName, input.groupId),
  }),
  defineTool({
    name: "group_create_or_update",
    description: "Creates or updates a group inside an API Management service instance.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: groupScopeSchema.extend({ body: groupCreateSchema, ifMatch: ifMatch.optional() }).strict(),
    handler: (input, client) =>
      client.createOrUpdateGroup(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.groupId,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "group_update",
    description: "Updates the details of the group specified by its identifier.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: groupScopeSchema.extend({ body: groupUpdateSchema, ifMatch }).strict(),
    handler: (input, client) =>
      client.updateGroup(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.groupId,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "group_delete",
    description: "Deletes a specific group of the API Management service instance.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
    inputSchema: groupScopeSchema.extend({ ifMatch }).strict(),
    handler: (input, client) =>
      client.deleteGroup(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.groupId,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "group_user_list",
    description: "Lists a collection of user entities associated with the group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users",
    inputSchema: groupScopeSchema.extend(listQuery).strict(),
    handler: (input, client) =>
      client.listGroupUsers(input.subscriptionId, input.resourceGroupName, input.serviceName, input.groupId, {
        filter: input.filter,
        top: input.top,
        skip: input.skip,
      }),
  }),
  defineTool({
    name: "group_user_check_entity_exists",
    description: "Checks that the user entity specified by identifier is associated with the group entity.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    inputSchema: groupUserScopeSchema,
    handler: (input, client) =>
      client.checkGroupUserEntityExists(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.groupId,
        input.userId
      ),
  }),
  defineTool({
    name: "group_user_create",
    description: "Adds an existing user to an existing group.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    inputSchema: groupUserScopeSchema,
    handler: (input, client) =>
      client.addGroupUser(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.groupId,
        input.userId
      ),
  }),
  defineTool({
    name: "group_user_delete",
    description: "Removes an existing user from an existing group.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
    inputSchema: groupUserScopeSchema,
    handler: (input, client) =>
      client.removeGroupUser(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.groupId,
        input.userId
      ),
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
  client: ApiManagementClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
