import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GroupContract,
  type GroupCreateParameters,
  type GroupUpdateParameters,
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

/** Semantic MCP server exposing every operation of the API Management group API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01";
const SERVER_VERSION = "2021-01-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GROUP_PATH = `${SERVICE_PATH}/groups/{groupId}`;
const GROUP_USER_PATH = `${GROUP_PATH}/users/{userId}`;

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("Azure resource group name");
const serviceName = z.string().min(1).describe("API Management service instance name");
const groupId = z.string().min(1).describe("Group identifier or name");
const userId = z.string().min(1).describe("User identifier or email");
const ifMatch = z.string().min(1).describe("ETag value for optimistic concurrency");

const serviceScope = { subscriptionId, resourceGroupName, serviceName };
const groupScope = { ...serviceScope, groupId };
const groupUserScope = { ...groupScope, userId };

const listFields = {
  filter: z
    .string()
    .min(1)
    .optional()
    .describe("OData filter, e.g. name eq 'developers' or substringof('dev', displayName)"),
  top: z.number().int().positive().max(500).optional().describe("Maximum number of records to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
};

const listGroupsSchema = z.object({ ...serviceScope, ...listFields }).strict();

const getGroupSchema = z.object({ ...groupScope }).strict();

const createGroupSchema = z
  .object({
    ...groupScope,
    displayName: z.string().min(1).describe("Group display name"),
    description: z.string().optional().describe("Group description"),
    type: z.string().optional().describe("Group type, e.g. custom or external"),
    externalId: z.string().optional().describe("External group identifier for AAD groups"),
    ifMatch: ifMatch.optional(),
  })
  .strict();

const updateGroupSchema = z
  .object({
    ...groupScope,
    ifMatch,
    displayName: z.string().min(1).optional().describe("New group display name"),
    description: z.string().optional().describe("New group description"),
    externalId: z.string().optional().describe("New external group identifier"),
  })
  .strict();

const deleteGroupSchema = z.object({ ...groupScope, ifMatch }).strict();

const listGroupUsersSchema = z.object({ ...groupScope, ...listFields }).strict();

const groupUserSchema = z.object({ ...groupUserScope }).strict();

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

function listOptions(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  const out: { filter?: string; top?: number; skip?: number } = {};
  if (parsed.filter !== undefined) {
    out.filter = parsed.filter;
  }
  if (parsed.top !== undefined) {
    out.top = parsed.top;
  }
  if (parsed.skip !== undefined) {
    out.skip = parsed.skip;
  }
  return out;
}

/** Group of coordinates every tool passes to the SDK client. */
type Scope = z.infer<typeof getGroupSchema>;

function scope(parsed: Scope): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  groupId: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    groupId: parsed.groupId,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "group_list_by_service",
      description:
        "List the groups defined within an API Management service instance, with optional OData filter and paging.",
      method: "GET",
      path: `${SERVICE_PATH}/groups`,
      operationId: "Group_ListByService",
      inputSchema: listGroupsSchema,
      handler: (input) =>
        run(listGroupsSchema, input, async (parsed) =>
          client.listGroups(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            listOptions(parsed)
          )
        ),
    },
    {
      name: "group_get_entity_tag",
      description: "Get the entity state (ETag) of a group without fetching its body.",
      method: "HEAD",
      path: GROUP_PATH,
      operationId: "Group_GetEntityTag",
      inputSchema: getGroupSchema,
      handler: (input) => run(getGroupSchema, input, async (parsed) => client.getGroupEntityTag(scope(parsed))),
    },
    {
      name: "group_get",
      description: "Get the details of a group specified by its identifier.",
      method: "GET",
      path: GROUP_PATH,
      operationId: "Group_Get",
      inputSchema: getGroupSchema,
      handler: (input) => run(getGroupSchema, input, async (parsed) => client.getGroup(scope(parsed))),
    },
    {
      name: "group_create_or_update",
      description: "Create a group, or update it when it already exists (optionally conditional on an ETag).",
      method: "PUT",
      path: GROUP_PATH,
      operationId: "Group_CreateOrUpdate",
      inputSchema: createGroupSchema,
      handler: (input) =>
        run(createGroupSchema, input, async (parsed): Promise<GroupContract> => {
          const properties: GroupCreateParameters["properties"] = { displayName: parsed.displayName };
          const body: GroupCreateParameters = {
            properties:
              parsed.description === undefined && parsed.type === undefined && parsed.externalId === undefined
                ? properties
                : {
                    ...properties,
                    ...(parsed.description === undefined ? {} : { description: parsed.description }),
                    ...(parsed.type === undefined ? {} : { type: parsed.type }),
                    ...(parsed.externalId === undefined ? {} : { externalId: parsed.externalId }),
                  },
          };
          return client.createOrUpdateGroup(scope(parsed), body, parsed.ifMatch);
        }),
    },
    {
      name: "group_update",
      description: "Update the display name, description or external id of an existing group.",
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "Group_Update",
      inputSchema: updateGroupSchema,
      handler: (input) =>
        run(updateGroupSchema, input, async (parsed): Promise<GroupContract> => {
          const body: GroupUpdateParameters = {
            properties: {
              ...(parsed.displayName === undefined ? {} : { displayName: parsed.displayName }),
              ...(parsed.description === undefined ? {} : { description: parsed.description }),
              ...(parsed.externalId === undefined ? {} : { externalId: parsed.externalId }),
            },
          };
          return client.updateGroup(scope(parsed), body, parsed.ifMatch);
        }),
    },
    {
      name: "group_delete",
      description: "Delete a specific group from the API Management service instance.",
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "Group_Delete",
      inputSchema: deleteGroupSchema,
      handler: (input) =>
        run(deleteGroupSchema, input, async (parsed) => {
          await client.deleteGroup(scope(parsed), parsed.ifMatch);
          return { deleted: true, groupId: parsed.groupId };
        }),
    },
    {
      name: "group_user_list",
      description: "List the users associated with a group, with optional OData filter and paging.",
      method: "GET",
      path: `${GROUP_PATH}/users`,
      operationId: "GroupUser_List",
      inputSchema: listGroupUsersSchema,
      handler: (input) =>
        run(listGroupUsersSchema, input, async (parsed) =>
          client.listGroupUsers(scope(parsed), listOptions(parsed))
        ),
    },
    {
      name: "group_user_check_entity_exists",
      description: "Check whether a user is already associated with a group.",
      method: "HEAD",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_CheckEntityExists",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed) => {
          const tag = await client.checkGroupUserExists({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            userId: parsed.userId,
          });
          return { exists: true, etag: tag.etag };
        }),
    },
    {
      name: "group_user_create",
      description: "Add an existing user to an existing group.",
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
      description: "Remove an existing user from an existing group.",
      method: "DELETE",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_Delete",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed) => {
          await client.removeGroupUser({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            userId: parsed.userId,
          });
          return { removed: true, userId: parsed.userId };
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
