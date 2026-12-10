import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimgroups-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const serviceShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe(
      "Subscription credentials which uniquely identify Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
    ),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service."),
};

const groupShape = {
  ...serviceShape,
  groupId: z
    .string()
    .min(1)
    .max(256)
    .describe("Group identifier. Must be unique in the current API Management service instance."),
};

const groupUserShape = {
  ...groupShape,
  userId: z
    .string()
    .min(1)
    .max(80)
    .describe("User identifier. Must be unique in the current API Management service instance."),
};

const apiVersionShape = {
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request."),
};

const listShape = {
  filter: z.string().min(1).optional().describe("OData filter expression supported by the operation."),
  top: z.number().int().min(1).optional().describe("Number of records to return."),
  skip: z.number().int().min(0).optional().describe("Number of records to skip."),
};

const groupTypeSchema = z.enum(["custom", "system", "external"]).describe("Group type.");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe(
    "ETag of the Entity. ETag should match the current entity state from the header response of the GET request or it should be * for unconditional update."
  );

const listGroupsSchema = z.object({ ...serviceShape, ...listShape, ...apiVersionShape }).strict();

const getGroupSchema = z.object({ ...groupShape, ...apiVersionShape }).strict();

const entityTagSchema = z.object({ ...groupShape, ...apiVersionShape }).strict();

const deleteGroupSchema = z
  .object({ ...groupShape, ifMatch: ifMatchSchema, ...apiVersionShape })
  .strict();

const groupPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Group description."),
    displayName: z
      .string()
      .min(1)
      .max(300)
      .optional()
      .describe("Group name."),
    externalId: z
      .string()
      .optional()
      .describe("Identifier of the external group from the external identity provider."),
    type: groupTypeSchema.optional(),
  })
  .strict();

const updateGroupSchema = z
  .object({
    ...groupShape,
    ifMatch: ifMatchSchema,
    body: z
      .object({ properties: groupPropertiesSchema.optional() })
      .strict()
      .describe("Parameters supplied to the Update Group operation."),
    ...apiVersionShape,
  })
  .strict();

const createGroupSchema = z
  .object({
    ...groupShape,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe(
        "ETag of the Entity. Not required when creating an entity, but required when updating an entity."
      ),
    body: z
      .object({
        properties: z
          .object({
            description: z.string().optional().describe("Group description."),
            displayName: z.string().min(1).max(300).describe("Group name."),
            externalId: z
              .string()
              .optional()
              .describe("Identifier of the external group from the external identity provider."),
            type: groupTypeSchema.optional(),
          })
          .strict(),
      })
      .strict()
      .describe("Parameters supplied to the Create Group operation."),
    ...apiVersionShape,
  })
  .strict();

const listGroupUsersSchema = z
  .object({ ...groupShape, ...listShape, ...apiVersionShape })
  .strict();

const groupUserSchema = z.object({ ...groupUserShape, ...apiVersionShape }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

function listOptions(parsed: {
  filter?: string;
  top?: number;
  skip?: number;
  apiVersion?: string;
}): { filter?: string; top?: number; skip?: number } {
  const query: { filter?: string; top?: number; skip?: number } = {};
  if (parsed.filter !== undefined) query.filter = parsed.filter;
  if (parsed.top !== undefined) query.top = parsed.top;
  if (parsed.skip !== undefined) query.skip = parsed.skip;
  return query;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "group_list_by_service",
      description:
        "Lists a collection of groups defined within an Azure API Management service instance, with OData filtering and paging.",
      ...endpoint("Group_ListByService"),
      operationId: "Group_ListByService",
      inputSchema: listGroupsSchema,
      handler: (input) =>
        run(listGroupsSchema, input, async (parsed): Promise<GroupCollection> => {
          return client.listGroups(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              ...listOptions(parsed),
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "group_delete",
      description: "Deletes a specific group of the API Management service instance.",
      ...endpoint("Group_Delete"),
      operationId: "Group_Delete",
      inputSchema: deleteGroupSchema,
      handler: (input) =>
        run(deleteGroupSchema, input, async (parsed) => {
          await client.deleteGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true, groupId: parsed.groupId };
        }),
    },
    {
      name: "group_get",
      description: "Gets the details of the group specified by its identifier.",
      ...endpoint("Group_Get"),
      operationId: "Group_Get",
      inputSchema: getGroupSchema,
      handler: (input) =>
        run(getGroupSchema, input, async (parsed): Promise<GroupContract> => {
          return client.getGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "group_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the group specified by its identifier.",
      ...endpoint("Group_GetEntityTag"),
      operationId: "Group_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed) => {
          const result = await client.getGroupEntityTag(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { etag: result.etag, status: result.status };
        }),
    },
    {
      name: "group_update",
      description: "Updates the details of the group specified by its identifier.",
      ...endpoint("Group_Update"),
      operationId: "Group_Update",
      inputSchema: updateGroupSchema,
      handler: (input) =>
        run(updateGroupSchema, input, async (parsed) => {
          await client.updateGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              ifMatch: parsed.ifMatch,
              body: { properties: parsed.body.properties },
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true, groupId: parsed.groupId };
        }),
    },
    {
      name: "group_create_or_update",
      description: "Creates or updates a group in the API Management service instance.",
      ...endpoint("Group_CreateOrUpdate"),
      operationId: "Group_CreateOrUpdate",
      inputSchema: createGroupSchema,
      handler: (input) =>
        run(createGroupSchema, input, async (parsed): Promise<GroupContract> => {
          return client.createOrUpdateGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              body: { properties: parsed.body.properties },
              ifMatch: parsed.ifMatch,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "group_user_list",
      description: "Lists a collection of user entities associated with the group.",
      ...endpoint("GroupUser_List"),
      operationId: "GroupUser_List",
      inputSchema: listGroupUsersSchema,
      handler: (input) =>
        run(listGroupUsersSchema, input, async (parsed): Promise<UserCollection> => {
          return client.listGroupUsers(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              ...listOptions(parsed),
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "group_user_delete",
      description: "Removes an existing user from an existing group.",
      ...endpoint("GroupUser_Delete"),
      operationId: "GroupUser_Delete",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed) => {
          await client.deleteGroupUser(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              userId: parsed.userId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { removed: true, groupId: parsed.groupId, userId: parsed.userId };
        }),
    },
    {
      name: "group_user_check_entity_exists",
      description: "Checks that the user entity specified by identifier is associated with the group entity.",
      ...endpoint("GroupUser_CheckEntityExists"),
      operationId: "GroupUser_CheckEntityExists",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed) => {
          const result = await client.checkGroupUserExists(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              userId: parsed.userId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { exists: true, status: result.status };
        }),
    },
    {
      name: "group_user_create",
      description: "Adds an existing user to an existing group.",
      ...endpoint("GroupUser_Create"),
      operationId: "GroupUser_Create",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed): Promise<UserContract> => {
          return client.createGroupUser(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
              userId: parsed.userId,
            },
            { apiVersion: parsed.apiVersion }
          );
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
