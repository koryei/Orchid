import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTag,
  type GroupCollection,
  type GroupContract,
  type GroupScope,
  type GroupUpdateParameters,
  type GroupUserScope,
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

/** Minimal listing of a tool for MCP `tools/list` responses. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12";
const SERVER_VERSION = "2021-12-01-preview";

const SERVICE_SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GROUPS_PATH = `${SERVICE_SCOPE}/groups`;
const GROUP_PATH = `${GROUPS_PATH}/{groupId}`;
const GROUP_USERS_PATH = `${GROUP_PATH}/users`;
const GROUP_USER_PATH = `${GROUP_USERS_PATH}/{userId}`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id (defaults to the client subscription)");
const resourceGroupName = z.string().min(1).describe("Resource group name");
const serviceName = z.string().min(1).describe("API Management service name");
const groupId = z.string().min(1).describe("Group identifier");
const userId = z.string().min(1).describe("User identifier");
const filter = z.string().min(1).optional().describe("OData $filter expression");
const top = z.number().int().positive().optional().describe("OData $top page size");
const skip = z.number().int().nonnegative().optional().describe("OData $skip offset");
const ifMatch = z.string().min(1).describe("ETag value for the If-Match header");

const scopeFields = { subscriptionId, resourceGroupName, serviceName };
const groupFields = { ...scopeFields, groupId };
const groupUserFields = { ...groupFields, userId };

const listSchema = z.object({ ...scopeFields, filter, top, skip }).strict();
const groupSchema = z.object(groupFields).strict();
const groupUserSchema = z.object(groupUserFields).strict();
const groupListMembersSchema = z.object({ ...groupFields, filter, top, skip }).strict();
const createSchema = z
  .object({
    ...groupFields,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("Optional ETag for the If-Match header (create-or-update semantics)"),
    properties: z
      .object({
        displayName: z.string().min(1).describe("Group display name"),
        description: z.string().optional().describe("Group description"),
        type: z.enum(["custom", "system", "external"]).optional().describe("Group type"),
        externalId: z.string().optional().describe("External directory group id"),
      })
      .strict(),
  })
  .strict();
const updateSchema = z
  .object({
    ...groupFields,
    ifMatch,
    properties: z
      .object({
        displayName: z.string().min(1).optional(),
        description: z.string().optional(),
        type: z.enum(["custom", "system", "external"]).optional(),
        externalId: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const deleteSchema = z.object({ ...groupFields, ifMatch }).strict();
const deleteMemberSchema = z.object(groupUserFields).strict();

interface ScopeInput {
  readonly subscriptionId?: string | undefined;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface GroupInput extends ScopeInput {
  readonly groupId: string;
}

interface GroupUserInput extends GroupInput {
  readonly userId: string;
}

function groupScope(input: GroupInput): GroupScope {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
    groupId: input.groupId,
  };
}

function groupUserScope(input: GroupUserInput): GroupUserScope {
  return { ...groupScope(input), userId: input.userId };
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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
      description: `Lists the groups of an API Management service instance (Group_ListByService, GET ${GROUPS_PATH}).`,
      method: "GET",
      path: GROUPS_PATH,
      operationId: "Group_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (p): Promise<GroupCollection> =>
          client.groupListByService({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            serviceName: p.serviceName,
            filter: p.filter,
            top: p.top,
            skip: p.skip,
          })
        ),
    },
    {
      name: "group_get_entity_tag",
      description: `Reads the ETag of a group (Group_GetEntityTag, HEAD ${GROUP_PATH}).`,
      method: "HEAD",
      path: GROUP_PATH,
      operationId: "Group_GetEntityTag",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, (p): Promise<EntityTag> => client.groupGetEntityTag(groupScope(p))),
    },
    {
      name: "group_get",
      description: `Reads one group by identifier (Group_Get, GET ${GROUP_PATH}).`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "Group_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, (p): Promise<GroupContract> => client.groupGet(groupScope(p))),
    },
    {
      name: "group_create_or_update",
      description: `Creates or replaces a group (Group_CreateOrUpdate, PUT ${GROUP_PATH}).`,
      method: "PUT",
      path: GROUP_PATH,
      operationId: "Group_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (p): Promise<GroupContract> =>
          client.groupCreateOrUpdate({
            ...groupScope(p),
            ifMatch: p.ifMatch,
            body: { properties: p.properties },
          })
        ),
    },
    {
      name: "group_update",
      description: `Updates a group, requires If-Match (Group_Update, PATCH ${GROUP_PATH}).`,
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "Group_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (p): Promise<GroupContract> => {
          const body: GroupUpdateParameters = { properties: p.properties };
          return client.groupUpdate({ ...groupScope(p), ifMatch: p.ifMatch, body });
        }),
    },
    {
      name: "group_delete",
      description: `Deletes a group, requires If-Match (Group_Delete, DELETE ${GROUP_PATH}).`,
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "Group_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (p): Promise<{ deleted: true }> => {
          await client.groupDelete({ ...groupScope(p), ifMatch: p.ifMatch });
          return { deleted: true };
        }),
    },
    {
      name: "group_user_list",
      description: `Lists the users that belong to a group (GroupUser_List, GET ${GROUP_USERS_PATH}).`,
      method: "GET",
      path: GROUP_USERS_PATH,
      operationId: "GroupUser_List",
      inputSchema: groupListMembersSchema,
      handler: (input) =>
        run(groupListMembersSchema, input, (p): Promise<UserCollection> =>
          client.groupUserList({
            ...groupScope(p),
            filter: p.filter,
            top: p.top,
            skip: p.skip,
          })
        ),
    },
    {
      name: "group_user_check_entity_exists",
      description: `Checks whether a user belongs to a group (GroupUser_CheckEntityExists, HEAD ${GROUP_USER_PATH}).`,
      method: "HEAD",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_CheckEntityExists",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (p): Promise<{ exists: boolean }> => ({
          exists: await client.groupUserCheckEntityExists(groupUserScope(p)),
        })),
    },
    {
      name: "group_user_create",
      description: `Adds an existing user to a group (GroupUser_Create, PUT ${GROUP_USER_PATH}).`,
      method: "PUT",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_Create",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, (p): Promise<UserContract> =>
          client.groupUserCreate(groupUserScope(p))
        ),
    },
    {
      name: "group_user_delete",
      description: `Removes a user from a group (GroupUser_Delete, DELETE ${GROUP_USER_PATH}).`,
      method: "DELETE",
      path: GROUP_USER_PATH,
      operationId: "GroupUser_Delete",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (p): Promise<{ removed: true }> => {
          await client.groupUserDelete(groupUserScope(p));
          return { removed: true };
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
