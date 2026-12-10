import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Summary of a tool as advertised by `tools/list`. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimgroups-2017-03-01-swagger";
const SERVER_VERSION = "2017-03-01";

const GROUPS_PATH = "/groups";
const GROUP_ITEM_PATH = "/groups/{groupId}";
const GROUP_USERS_PATH = "/groups/{groupId}/users";
const GROUP_USER_ITEM_PATH = "/groups/{groupId}/users/{uid}";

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
  .describe('Entity state (ETag) version; "*" applies the operation unconditionally');

const groupType = z
  .enum(["custom", "system", "external"])
  .describe("Group type: custom, system or external");

const listFields = {
  filter: z
    .string()
    .optional()
    .describe(
      "OData filter; id, name and description support ge, le, eq, ne, gt, lt plus substringof, contains, startswith, endswith; type supports eq, ne"
    ),
  top: z.number().int().min(1).optional().describe("Number of records to return"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip"),
};

const groupCreateBody = z
  .object({
    description: z.string().optional(),
    externalId: z.string().optional(),
    name: z.string().min(1).max(300),
    type: groupType.optional(),
  })
  .strict()
  .describe("Create parameters");

const groupUpdateBody = z
  .object({
    description: z.string().optional(),
    externalId: z.string().optional(),
    name: z.string().min(1).max(300).optional(),
    type: groupType.optional(),
  })
  .strict()
  .describe("Update parameters");

const groupListSchema = z.object({ ...listFields }).strict();

const groupIdSchema = z.object({ groupId }).strict();

const groupDeleteSchema = z.object({ groupId, ifMatch }).strict();

const groupUpdateSchema = z.object({ groupId, ifMatch, body: groupUpdateBody }).strict();

const groupUpsertSchema = z.object({ groupId, body: groupCreateBody }).strict();

const groupUsersListSchema = z.object({ groupId, ...listFields }).strict();

const groupUserSchema = z.object({ groupId, uid }).strict();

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
      name: "group_list",
      description:
        "Lists a collection of groups defined within an API Management service instance, with optional OData filtering and paging.",
      method: "GET",
      path: GROUPS_PATH,
      operationId: "Group_List",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(
          groupListSchema,
          input,
          (parsed): Promise<GroupCollection> =>
            client.groupList({ filter: parsed.filter, top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "group_delete",
      description:
        "Deletes the specific group of the API Management service instance. Requires the If-Match entity state version header.",
      method: "DELETE",
      path: GROUP_ITEM_PATH,
      operationId: "Group_Delete",
      inputSchema: groupDeleteSchema,
      handler: (input) =>
        run(groupDeleteSchema, input, async (parsed): Promise<string> => {
          await client.groupDelete({ groupId: parsed.groupId, ifMatch: parsed.ifMatch });
          return "deleted";
        }),
    },
    {
      name: "group_get",
      description: "Gets the details of the group specified by its identifier.",
      method: "GET",
      path: GROUP_ITEM_PATH,
      operationId: "Group_Get",
      inputSchema: groupIdSchema,
      handler: (input) =>
        run(
          groupIdSchema,
          input,
          (parsed): Promise<GroupContract> => client.groupGet({ groupId: parsed.groupId })
        ),
    },
    {
      name: "group_update",
      description:
        "Updates the details of the group specified by its identifier. Requires the If-Match entity state version header.",
      method: "PATCH",
      path: GROUP_ITEM_PATH,
      operationId: "Group_Update",
      inputSchema: groupUpdateSchema,
      handler: (input) =>
        run(groupUpdateSchema, input, async (parsed): Promise<string> => {
          await client.groupUpdate({
            groupId: parsed.groupId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          });
          return "updated";
        }),
    },
    {
      name: "group_create_or_update",
      description: "Creates or updates a group in the API Management service instance.",
      method: "PUT",
      path: GROUP_ITEM_PATH,
      operationId: "Group_CreateOrUpdate",
      inputSchema: groupUpsertSchema,
      handler: (input) =>
        run(
          groupUpsertSchema,
          input,
          async (parsed): Promise<GroupContract | undefined> => {
            const result = await client.groupCreateOrUpdate({
              groupId: parsed.groupId,
              body: parsed.body,
            });
            return result;
          }
        ),
    },
    {
      name: "group_user_list",
      description:
        "Lists a collection of the members of the group specified by its identifier, with optional OData filtering and paging.",
      method: "GET",
      path: GROUP_USERS_PATH,
      operationId: "GroupUser_List",
      inputSchema: groupUsersListSchema,
      handler: (input) =>
        run(
          groupUsersListSchema,
          input,
          (parsed): Promise<UserCollection> =>
            client.groupUserList({
              groupId: parsed.groupId,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
        ),
    },
    {
      name: "group_user_delete",
      description: "Removes an existing user from an existing group.",
      method: "DELETE",
      path: GROUP_USER_ITEM_PATH,
      operationId: "GroupUser_Delete",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(groupUserSchema, input, async (parsed): Promise<string> => {
          await client.groupUserDelete({ groupId: parsed.groupId, uid: parsed.uid });
          return "removed";
        }),
    },
    {
      name: "group_user_create",
      description: "Adds a user to the specified group.",
      method: "PUT",
      path: GROUP_USER_ITEM_PATH,
      operationId: "GroupUser_Create",
      inputSchema: groupUserSchema,
      handler: (input) =>
        run(
          groupUserSchema,
          input,
          async (parsed): Promise<UserContract | undefined> => {
            const result = await client.groupUserCreate({
              groupId: parsed.groupId,
              uid: parsed.uid,
            });
            return result;
          }
        ),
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
