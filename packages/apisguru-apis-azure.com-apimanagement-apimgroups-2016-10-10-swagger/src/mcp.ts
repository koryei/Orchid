import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GroupCollection,
  type GroupContract,
  type UserCollection,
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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimgroups-2016-10-10-swagger";
const SERVER_VERSION = "2016-10-10";

const GROUPS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups";
const GROUP_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}";
const GROUP_USERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users";
const GROUP_USER_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/groups/{groupId}/users/{uid}";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, "Invalid Api Management service name")
  .describe("The name of the API Management service");
const groupId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/, "Invalid group identifier")
  .describe("Group identifier, unique in the current API Management service instance");
const uid = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/, "Invalid user identifier")
  .describe("User identifier, unique in the current API Management service instance");
const ifMatch = z
  .string()
  .min(1)
  .describe('The entity state (Etag) version, "*" applies the operation unconditionally');

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const groupType = z
  .enum(["Custom", "System", "External"])
  .describe("Group type: Custom, System or External");

const listFields = {
  filter: z
    .string()
    .optional()
    .describe(
      "OData filter; `id`, `name` and `description` support ge, le, eq, ne, gt, lt, type supports eq, ne"
    ),
  top: z.number().int().min(1).optional().describe("Number of records to return"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip"),
};

const groupCreateSchema = z
  .object({
    ...serviceFields,
    groupId,
    body: z
      .object({
        description: z.string().optional(),
        externalId: z.string().optional(),
        name: z.string().min(1).max(300),
        type: groupType.optional(),
      })
      .strict()
      .describe("Create parameters"),
  })
  .strict();

const groupUpdateSchema = z
  .object({
    ...serviceFields,
    groupId,
    ifMatch,
    body: z
      .object({
        description: z.string().optional(),
        externalId: z.string().optional(),
        name: z.string().min(1).max(300).optional(),
        type: groupType.optional(),
      })
      .strict()
      .describe("Update parameters"),
  })
  .strict();

const listSchema = z.object({ ...serviceFields, ...listFields }).strict();

const groupIdSchema = z.object({ ...serviceFields, groupId }).strict();

const groupDeleteSchema = z.object({ ...serviceFields, groupId, ifMatch }).strict();

const groupUsersListSchema = z.object({ ...serviceFields, groupId, ...listFields }).strict();

const groupUserSchema = z.object({ ...serviceFields, groupId, uid }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "groups_list_by_service",
      description:
        "Lists a collection of groups defined within an Api Management service instance, with optional OData filtering and paging.",
      method: "GET",
      path: GROUPS_PATH,
      operationId: "Groups_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          (parsed): Promise<GroupCollection> =>
            client.groupsList({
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
      name: "groups_delete",
      description:
        "Deletes the specific group of the Api Management service instance. Requires an If-Match entity state version header.",
      method: "DELETE",
      path: GROUP_ITEM_PATH,
      operationId: "Groups_Delete",
      inputSchema: groupDeleteSchema,
      handler: (input) =>
        run(groupDeleteSchema, input, async (parsed): Promise<string> => {
          await client.groupDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            ifMatch: parsed.ifMatch,
          });
          return "deleted";
        }),
    },
    {
      name: "groups_get",
      description: "Gets the details of the group specified by its identifier.",
      method: "GET",
      path: GROUP_ITEM_PATH,
      operationId: "Groups_Get",
      inputSchema: groupIdSchema,
      handler: (input) =>
        run(
          groupIdSchema,
          input,
          (parsed): Promise<GroupContract> =>
            client.groupGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              groupId: parsed.groupId,
            })
        ),
    },
    {
      name: "groups_update",
      description:
        "Updates the details of the group specified by its identifier. Requires an If-Match entity state version header.",
      method: "PATCH",
      path: GROUP_ITEM_PATH,
      operationId: "Groups_Update",
      inputSchema: groupUpdateSchema,
      handler: (input) =>
        run(groupUpdateSchema, input, async (parsed): Promise<string> => {
          await client.groupUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          });
          return "updated";
        }),
    },
    {
      name: "groups_create_or_update",
      description: "Creates or updates a group in the Api Management service instance.",
      method: "PUT",
      path: GROUP_ITEM_PATH,
      operationId: "Groups_CreateOrUpdate",
      inputSchema: groupCreateSchema,
      handler: (input) =>
        run(groupCreateSchema, input, async (parsed): Promise<string> => {
          await client.groupCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            body: parsed.body,
          });
          return "created-or-updated";
        }),
    },
    {
      name: "group_users_list_by_groups",
      description:
        "Lists a collection of the members of the group specified by its identifier, with optional OData filtering and paging.",
      method: "GET",
      path: GROUP_USERS_PATH,
      operationId: "GroupUsers_ListByGroups",
      inputSchema: groupUsersListSchema,
      handler: (input) =>
        run(
          groupUsersListSchema,
          input,
          (parsed): Promise<UserCollection> =>
            client.groupUsersList({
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
      name: "group_users_delete",
      description: "Removes an existing user from an existing group.",
      method: "DELETE",
      path: GROUP_USER_ITEM_PATH,
      operationId: "GroupUsers_Delete",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed): Promise<string> => {
          await client.groupUserDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            uid: parsed.uid,
          });
          return "removed";
        }),
    },
    {
      name: "group_users_create",
      description: "Adds a user to the specified group.",
      method: "PUT",
      path: GROUP_USER_ITEM_PATH,
      operationId: "GroupUsers_Create",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed): Promise<string> => {
          await client.groupUserCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            groupId: parsed.groupId,
            uid: parsed.uid,
          });
          return "added";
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
