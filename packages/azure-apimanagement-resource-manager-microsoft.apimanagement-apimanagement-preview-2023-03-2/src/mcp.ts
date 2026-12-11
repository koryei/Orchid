import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTag,
  type GroupCollection,
  type GroupContract,
  type UserCollection,
  type UserContract,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure API Management Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-2";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GROUP_PATH = `${SERVICE_PATH}/groups/{groupId}`;
const GROUP_USERS_PATH = `${GROUP_PATH}/users`;
const GROUP_USER_PATH = `${GROUP_USERS_PATH}/{userId}`;

const id = (description: string): z.ZodString => z.string().min(1).describe(description);

const serviceScopeShape = {
  subscriptionId: id("Azure subscription identifier"),
  resourceGroupName: id("Azure resource group name"),
  serviceName: id("API Management service instance name"),
};

const groupScopeShape = {
  ...serviceScopeShape,
  groupId: id("Group identifier, unique within the service instance"),
};

const userScopeShape = {
  ...groupScopeShape,
  userId: id("User identifier, unique within the service instance"),
};

const listShape = {
  filter: z.string().optional().describe("OData $filter expression, e.g. \"name eq 'developers'\""),
  top: z.number().int().min(1).optional().describe("Maximum number of records to return ($top)"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip ($skip)"),
};

const groupPropertiesSchema = z
  .object({
    displayName: z.string().optional().describe("Group name visible to users"),
    description: z.string().optional().describe("Group description"),
    builtIn: z.boolean().optional().describe("True for immutable system groups"),
    type: z.string().optional().describe("Group type, e.g. system, custom or external"),
    externalId: z.string().optional().describe("Identifier of the external identity provider group"),
  })
  .strict();

const listGroupsSchema = z.object({ ...serviceScopeShape, ...listShape }).strict();

const groupSchema = z.object({ ...groupScopeShape }).strict();

const createGroupSchema = z
  .object({
    ...groupScopeShape,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
    parameters: z
      .object({ properties: groupPropertiesSchema })
      .strict()
      .describe("Create parameters: the group properties"),
  })
  .strict();

const updateGroupSchema = z
  .object({
    ...groupScopeShape,
    ifMatch: z.string().min(1).describe("ETag of the current entity (If-Match is required)"),
    parameters: z
      .object({ properties: groupPropertiesSchema.optional() })
      .strict()
      .describe("Update parameters: the group properties to change"),
  })
  .strict();

const deleteGroupSchema = z
  .object({
    ...groupScopeShape,
    ifMatch: z.string().min(1).describe("ETag of the current entity (If-Match is required)"),
  })
  .strict();

const listGroupUsersSchema = z.object({ ...groupScopeShape, ...listShape }).strict();

const groupUserSchema = z.object({ ...userScopeShape }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "group_list_by_service",
      description:
        "Lists a collection of groups defined within an API Management service instance (GET .../groups).",
      method: "GET",
      path: `${SERVICE_PATH}/groups`,
      operationId: "Group_ListByService",
      inputSchema: listGroupsSchema,
      handler: (input) =>
        run(listGroupsSchema, input, async (parsed): Promise<GroupCollection> =>
          client.listGroups({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "group_get_entity_tag",
      description: "Gets the entity state (Etag) version of a group (HEAD .../groups/{groupId}).",
      method: "HEAD",
      path: GROUP_PATH,
      operationId: "Group_GetEntityTag",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<EntityTag> =>
          client.getGroupEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
          })
        ),
    },
    {
      name: "group_get",
      description: "Gets the details of a group specified by its identifier (GET .../groups/{groupId}).",
      method: "GET",
      path: GROUP_PATH,
      operationId: "Group_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<GroupContract> =>
          client.getGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
          })
        ),
    },
    {
      name: "group_create_or_update",
      description: "Creates or updates a group (PUT .../groups/{groupId}).",
      method: "PUT",
      path: GROUP_PATH,
      operationId: "Group_CreateOrUpdate",
      inputSchema: createGroupSchema,
      handler: (input) =>
        run(createGroupSchema, input, async (parsed): Promise<GroupContract> =>
          client.createOrUpdateGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            ifMatch: parsed.ifMatch,
            parameters: parsed.parameters,
          })
        ),
    },
    {
      name: "group_update",
      description: "Updates the details of a group specified by its identifier (PATCH .../groups/{groupId}).",
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "Group_Update",
      inputSchema: updateGroupSchema,
      handler: (input) =>
        run(updateGroupSchema, input, async (parsed): Promise<GroupContract> =>
          client.updateGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            ifMatch: parsed.ifMatch,
            parameters: parsed.parameters,
          })
        ),
    },
    {
      name: "group_delete",
      description: "Deletes a specific group of the API Management service instance (DELETE .../groups/{groupId}).",
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "Group_Delete",
      inputSchema: deleteGroupSchema,
      handler: (input) =>
        run(deleteGroupSchema, input, async (parsed): Promise<string> => {
          await client.deleteGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            ifMatch: parsed.ifMatch,
          });
          return `Group ${parsed.groupId} deleted`;
        }),
    },
    {
      name: "group_user_list",
      description: "Lists a collection of users associated with a group (GET .../groups/{groupId}/users).",
      method: "GET",
      path: GROUP_USERS_PATH,
      operationId: "GroupUser_List",
      inputSchema: listGroupUsersSchema,
      handler: (input) =>
        run(listGroupUsersSchema, input, async (parsed): Promise<UserCollection> =>
          client.listGroupUsers({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "group_user_check_entity_exists",
      description:
        "Checks that a user entity is associated with the group entity (HEAD .../groups/{groupId}/users/{userId}).",
      method: "HEAD",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_CheckEntityExists",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed): Promise<{ exists: boolean }> => ({
          exists: await client.checkGroupUserExists({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            userId: parsed.userId,
          }),
        })),
    },
    {
      name: "group_user_create",
      description: "Adds an existing user to an existing group (PUT .../groups/{groupId}/users/{userId}).",
      method: "PUT",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_Create",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed): Promise<UserContract> =>
          client.addGroupUser({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "group_user_delete",
      description: "Removes an existing user from an existing group (DELETE .../groups/{groupId}/users/{userId}).",
      method: "DELETE",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_Delete",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed): Promise<string> => {
          await client.removeGroupUser({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            userId: parsed.userId,
          });
          return `User ${parsed.userId} removed from group ${parsed.groupId}`;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
