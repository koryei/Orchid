import { z } from "zod";
import {
  ApiError,
  GroupClient,
  type ClientOptions,
  type GroupCollection,
  type GroupContract,
  type OperationResult,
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

/** Semantic MCP server exposing every operation of the Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-4";
const SERVER_VERSION = "0.0.1";

const GROUPS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups";
const GROUP_PATH = `${GROUPS_PATH}/{groupId}`;
const GROUP_USERS_PATH = `${GROUP_PATH}/users`;
const GROUP_USER_PATH = `${GROUP_USERS_PATH}/{userId}`;

const resourceGroupName = z.string().min(1).describe("The name of the resource group, e.g. rg1");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("The name of the API Management service, e.g. apimService1");
const groupId = z
  .string()
  .min(1)
  .max(256)
  .describe("Group identifier, unique in the API Management service instance");
const userId = z
  .string()
  .min(1)
  .max(80)
  .describe("User identifier, unique in the API Management service instance");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request");

const filter = z.string().min(1).optional().describe("OData filter expression");
const top = z.number().int().min(1).optional().describe("Number of records to return");
const skip = z.number().int().min(0).optional().describe("Number of records to skip");

const groupType = z.enum(["custom", "system", "external"]).describe("Group type");

const groupBody = z
  .object({
    properties: z
      .object({
        description: z.string().optional().describe("Group description"),
        displayName: z.string().min(1).max(300).optional().describe("Group name"),
        externalId: z
          .string()
          .optional()
          .describe("Identifier of the external group from the identity provider"),
        type: groupType.optional(),
      })
      .strict()
      .optional()
      .describe("Group properties"),
  })
  .strict();

const listByServiceSchema = z
  .object({ resourceGroupName, serviceName, filter, top, skip, apiVersion })
  .strict();

const groupSchema = z.object({ resourceGroupName, serviceName, groupId, apiVersion }).strict();

const createOrUpdateGroupSchema = groupSchema
  .extend({
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity; omit when creating a new entity"),
    body: groupBody.describe("Create parameters"),
  })
  .strict();

const updateGroupSchema = groupSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for unconditional update"),
    body: groupBody.describe("Update parameters"),
  })
  .strict();

const deleteGroupSchema = groupSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for unconditional delete"),
  })
  .strict();

const listGroupUsersSchema = z
  .object({ resourceGroupName, serviceName, groupId, filter, top, skip, apiVersion })
  .strict();

const groupUserSchema = z
  .object({ resourceGroupName, serviceName, groupId, userId, apiVersion })
  .strict();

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
export function createMcpTools(client: GroupClient): readonly McpTool[] {
  return [
    {
      name: "group_list_by_service",
      description:
        "Lists a collection of groups defined within an Azure API Management service instance (GET .../groups).",
      method: "GET",
      path: GROUPS_PATH,
      operationId: "Group_ListByService",
      inputSchema: listByServiceSchema,
      handler: (input) =>
        run(
          listByServiceSchema,
          input,
          async (parsed): Promise<GroupCollection> =>
            client.groupListByService({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "group_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the group specified by its identifier (HEAD .../groups/{groupId}).",
      method: "HEAD",
      path: GROUP_PATH,
      operationId: "Group_GetEntityTag",
      inputSchema: groupSchema,
      handler: (input) =>
        run(
          groupSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.groupGetEntityTag({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "group_get",
      description: "Gets the details of the group specified by its identifier (GET .../groups/{groupId}).",
      method: "GET",
      path: GROUP_PATH,
      operationId: "Group_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(
          groupSchema,
          input,
          async (parsed): Promise<GroupContract> =>
            client.groupGet({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "group_create_or_update",
      description: "Creates or updates a group (PUT .../groups/{groupId}).",
      method: "PUT",
      path: GROUP_PATH,
      operationId: "Group_CreateOrUpdate",
      inputSchema: createOrUpdateGroupSchema,
      handler: (input) =>
        run(
          createOrUpdateGroupSchema,
          input,
          async (parsed): Promise<GroupContract> =>
            client.groupCreateOrUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              ifMatch: parsed.ifMatch,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "group_update",
      description: "Updates the details of the group specified by its identifier (PATCH .../groups/{groupId}).",
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "Group_Update",
      inputSchema: updateGroupSchema,
      handler: (input) =>
        run(
          updateGroupSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.groupUpdate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              ifMatch: parsed.ifMatch,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "group_delete",
      description:
        "Deletes a specific group of the API Management service instance (DELETE .../groups/{groupId}).",
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "Group_Delete",
      inputSchema: deleteGroupSchema,
      handler: (input) =>
        run(
          deleteGroupSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.groupDelete({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              ifMatch: parsed.ifMatch,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "group_user_list",
      description:
        "Lists a collection of user entities associated with the group (GET .../groups/{groupId}/users).",
      method: "GET",
      path: GROUP_USERS_PATH,
      operationId: "GroupUser_List",
      inputSchema: listGroupUsersSchema,
      handler: (input) =>
        run(
          listGroupUsersSchema,
          input,
          async (parsed): Promise<UserCollection> =>
            client.groupUserList({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "group_user_check_entity_exists",
      description:
        "Checks that the user entity specified by identifier is associated with the group entity (HEAD .../groups/{groupId}/users/{userId}).",
      method: "HEAD",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_CheckEntityExists",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(
          groupUserSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.groupUserCheckEntityExists({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              userId: parsed.userId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "group_user_create",
      description:
        "Adds an existing user to an existing group (PUT .../groups/{groupId}/users/{userId}).",
      method: "PUT",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_Create",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(
          groupUserSchema,
          input,
          async (parsed): Promise<UserContract> =>
            client.groupUserCreate({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              userId: parsed.userId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "group_user_delete",
      description:
        "Removes an existing user from an existing group (DELETE .../groups/{groupId}/users/{userId}).",
      method: "DELETE",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_Delete",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(
          groupUserSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.groupUserDelete({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              userId: parsed.userId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GroupClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GroupClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GroupClient());

export type { ClientOptions };
