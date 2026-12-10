import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTag,
  type GroupPathParams,
  type GroupUserPathParams,
  type ListQuery,
  type ServicePathParams,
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

/** Semantic MCP server exposing every operation of the API Management Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-2";
const SERVER_VERSION = "2022-09-01-preview";

const servicePathSchema = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const groupPathSchema = {
  ...servicePathSchema,
  groupId: z.string().min(1).describe("Group identifier or name"),
};

const groupUserPathSchema = {
  ...groupPathSchema,
  userId: z.string().min(1).describe("User identifier"),
};

const listQuerySchema = {
  $filter: z.string().min(1).optional().describe("OData filter expression"),
  $top: z.number().int().nonnegative().optional().describe("Maximum number of records to return"),
  $skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
};

const listGroupsSchema = z.object({ ...servicePathSchema, ...listQuerySchema }).strict();
const groupEntityTagSchema = z.object({ ...groupPathSchema }).strict();
const getGroupSchema = z.object({ ...groupPathSchema }).strict();
const createOrUpdateGroupSchema = z
  .object({
    ...groupPathSchema,
    body: z.record(z.string(), z.unknown()).describe("Group create parameters"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();
const updateGroupSchema = z
  .object({
    ...groupPathSchema,
    body: z.record(z.string(), z.unknown()).describe("Group update parameters"),
    ifMatch: z.string().min(1).describe("ETag of the entity being updated"),
  })
  .strict();
const deleteGroupSchema = z
  .object({ ...groupPathSchema, ifMatch: z.string().min(1).describe("ETag of the entity being deleted") })
  .strict();
const listGroupUsersSchema = z.object({ ...groupPathSchema, ...listQuerySchema }).strict();
const checkGroupUserSchema = z.object({ ...groupUserPathSchema }).strict();
const addGroupUserSchema = z.object({ ...groupUserPathSchema }).strict();
const removeGroupUserSchema = z.object({ ...groupUserPathSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "OK" }] };
  }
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

function serviceParams(parsed: ServicePathParams): ServicePathParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function groupParams(parsed: GroupPathParams): GroupPathParams {
  return { ...serviceParams(parsed), groupId: parsed.groupId };
}

function groupUserParams(parsed: GroupUserPathParams): GroupUserPathParams {
  return { ...groupParams(parsed), userId: parsed.userId };
}

function listQuery(parsed: ListQuery): ListQuery {
  return { $filter: parsed.$filter, $top: parsed.$top, $skip: parsed.$skip };
}

function tagText(tag: EntityTag): string {
  return tag === undefined ? "Entity does not exist" : `ETag: ${tag}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "group_list_by_service",
      description: "Lists a collection of groups defined within a service instance (GET groups).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups",
      operationId: "Group_ListByService",
      inputSchema: listGroupsSchema,
      handler: (input) =>
        run(listGroupsSchema, input, async (parsed) => client.listGroups(serviceParams(parsed), listQuery(parsed))),
    },
    {
      name: "group_get_entity_tag",
      description: "Gets the entity state (Etag) version of the group specified by its identifier (HEAD group).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      operationId: "Group_GetEntityTag",
      inputSchema: groupEntityTagSchema,
      handler: (input) =>
        run(groupEntityTagSchema, input, async (parsed) => tagText(await client.getGroupEntityTag(groupParams(parsed)))),
    },
    {
      name: "group_get",
      description: "Gets the details of the group specified by its identifier (GET group).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      operationId: "Group_Get",
      inputSchema: getGroupSchema,
      handler: (input) => run(getGroupSchema, input, async (parsed) => client.getGroup(groupParams(parsed))),
    },
    {
      name: "group_create_or_update",
      description: "Creates or updates a group (PUT group).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      operationId: "Group_CreateOrUpdate",
      inputSchema: createOrUpdateGroupSchema,
      handler: (input) =>
        run(createOrUpdateGroupSchema, input, async (parsed) =>
          client.createOrUpdateGroup(groupParams(parsed), parsed.body, parsed.ifMatch)
        ),
    },
    {
      name: "group_update",
      description: "Updates the details of the group specified by its identifier (PATCH group).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      operationId: "Group_Update",
      inputSchema: updateGroupSchema,
      handler: (input) =>
        run(updateGroupSchema, input, async (parsed) =>
          client.updateGroup(groupParams(parsed), parsed.body, parsed.ifMatch)
        ),
    },
    {
      name: "group_delete",
      description: "Deletes a specific group of the API Management service instance (DELETE group).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}",
      operationId: "Group_Delete",
      inputSchema: deleteGroupSchema,
      handler: (input) =>
        run(deleteGroupSchema, input, async (parsed) => {
          await client.deleteGroup(groupParams(parsed), parsed.ifMatch);
          return "Deleted";
        }),
    },
    {
      name: "group_user_list",
      description: "Lists a collection of user entities associated with the group (GET group users).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users",
      operationId: "GroupUser_List",
      inputSchema: listGroupUsersSchema,
      handler: (input) =>
        run(listGroupUsersSchema, input, async (parsed) =>
          client.listGroupUsers(groupParams(parsed), listQuery(parsed))
        ),
    },
    {
      name: "group_user_check_entity_exists",
      description: "Checks that a user entity is associated with the group entity (HEAD group user).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
      operationId: "GroupUser_CheckEntityExists",
      inputSchema: checkGroupUserSchema,
      handler: (input) =>
        run(checkGroupUserSchema, input, async (parsed) => {
          const exists = await client.checkGroupUserExists(groupUserParams(parsed));
          return exists ? "Entity exists" : "Entity does not exist";
        }),
    },
    {
      name: "group_user_create",
      description: "Adds an existing user to an existing group (PUT group user).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
      operationId: "GroupUser_Create",
      inputSchema: addGroupUserSchema,
      handler: (input) =>
        run(addGroupUserSchema, input, async (parsed) => client.addGroupUser(groupUserParams(parsed))),
    },
    {
      name: "group_user_delete",
      description: "Removes an existing user from an existing group (DELETE group user).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{userId}",
      operationId: "GroupUser_Delete",
      inputSchema: removeGroupUserSchema,
      handler: (input) =>
        run(removeGroupUserSchema, input, async (parsed) => {
          await client.removeGroupUser(groupUserParams(parsed));
          return "Removed";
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
