import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Group,
  type GroupCollection,
  type ResourceSchema,
  type ServiceProviderConfigs,
  type User,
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

/** Semantic MCP server exposing every operation of the Citrix SCIM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-citrixonline.com-scim-na-swagger";
const SERVER_VERSION = "0.0.1";

const keySchema = z.union([z.number().int(), z.string().min(1)]);

const emptySchema = z.object({}).strict();

const listSchema = z
  .object({
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("SCIM filter expression, e.g. displayName eq \"Engineering\""),
  })
  .strict();

const memberSchema = z
  .object({
    type: z.enum(["group", "user"]).describe("The type of member"),
    value: z.string().min(1).describe("A groupKey or userKey depending on the member type"),
  })
  .strict();

const groupDefinitionSchema = z
  .object({
    displayName: z.string().min(1).max(128).describe("The group's display name"),
    members: z.array(memberSchema).max(100).optional().describe("An array of members"),
  })
  .strict();

const userDefinitionSchema = z
  .object({
    displayName: z.string().optional().describe("The user's display name"),
    locale: z.string().optional().describe("The user's language settings"),
    name: z
      .object({
        familyName: z.string().max(60).describe("The user's surname"),
        givenName: z.string().max(60).describe("The user's first name"),
      })
      .strict()
      .optional()
      .describe("The full name of the user"),
    password: z.string().optional().describe("The user's password"),
    timezone: z.string().optional().describe("The user's time zone"),
    userName: z.string().max(128).optional().describe("The user's username, usually an email"),
  })
  .strict();

const groupKeySchema = z
  .object({ groupKey: keySchema.describe("The key of the group in the organization domain") })
  .strict();

const userKeySchema = z
  .object({ userKey: keySchema.describe("The key of the user in the organization domain") })
  .strict();

const groupEditSchema = z
  .object({
    groupKey: keySchema.describe("The key of the group in the organization domain"),
    group: groupDefinitionSchema.describe("The group definition to send"),
  })
  .strict();

const userEditSchema = z
  .object({
    userKey: keySchema.describe("The key of the user in the organization domain"),
    user: userDefinitionSchema.describe("The user definition to send"),
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_groups",
      description:
        "Query multiple group identities in the organization domain with optional SCIM filtering, sorting and pagination (GET /Groups).",
      method: "GET",
      path: "/Groups",
      operationId: "getGroups",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<GroupCollection> =>
          client.getGroups({ filter: parsed.filter })
        ),
    },
    {
      name: "create_group",
      description: "Create a new organization group and add it to the user domain (POST /Groups).",
      method: "POST",
      path: "/Groups",
      operationId: "createGroup",
      inputSchema: groupDefinitionSchema,
      handler: (input) =>
        run(groupDefinitionSchema, input, async (parsed): Promise<Group> => client.createGroup(parsed)),
    },
    {
      name: "delete_group",
      description: "Delete a group from the organization (DELETE /Groups/{groupKey}).",
      method: "DELETE",
      path: "/Groups/{groupKey}",
      operationId: "deleteGroup",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(groupKeySchema, input, async (parsed): Promise<void> => client.deleteGroup(parsed.groupKey)),
    },
    {
      name: "get_group",
      description: "Query details of one group in the organization domain (GET /Groups/{groupKey}).",
      method: "GET",
      path: "/Groups/{groupKey}",
      operationId: "getGroup",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(groupKeySchema, input, async (parsed): Promise<Group> => client.getGroup(parsed.groupKey)),
    },
    {
      name: "update_group",
      description:
        "Update one or more values of an existing group without sending the full definition (PATCH /Groups/{groupKey}).",
      method: "PATCH",
      path: "/Groups/{groupKey}",
      operationId: "updateGroup",
      inputSchema: groupEditSchema,
      handler: (input) =>
        run(groupEditSchema, input, async (parsed): Promise<Group> =>
          client.updateGroup(parsed.groupKey, parsed.group)
        ),
    },
    {
      name: "replace_group",
      description: "Replace an existing group with a full definition (PUT /Groups/{groupKey}).",
      method: "PUT",
      path: "/Groups/{groupKey}",
      operationId: "replaceGroup",
      inputSchema: groupEditSchema,
      handler: (input) =>
        run(groupEditSchema, input, async (parsed): Promise<Group> =>
          client.replaceGroup(parsed.groupKey, parsed.group)
        ),
    },
    {
      name: "get_user_schema",
      description: "Query the SCIM user resource schema (GET /Schemas/Users).",
      method: "GET",
      path: "/Schemas/Users",
      operationId: "getUserSchema",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ResourceSchema> => client.getUserSchema()),
    },
    {
      name: "get_service_provider_configs",
      description: "Query the SCIM service provider configuration (GET /ServiceProviderConfigs).",
      method: "GET",
      path: "/ServiceProviderConfigs",
      operationId: "getServiceProviderConfigs",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ServiceProviderConfigs> =>
          client.getServiceProviderConfigs()
        ),
    },
    {
      name: "get_users",
      description:
        "Query multiple user identities in the organization domain with an optional SCIM filter (GET /Users).",
      method: "GET",
      path: "/Users",
      operationId: "getUsers",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<UserCollection> =>
          client.getUsers({ filter: parsed.filter })
        ),
    },
    {
      name: "create_user",
      description: "Create a new organization user and add them to the user domain (POST /Users).",
      method: "POST",
      path: "/Users",
      operationId: "createUsers",
      inputSchema: userDefinitionSchema,
      handler: (input) =>
        run(userDefinitionSchema, input, async (parsed): Promise<User> => client.createUsers(parsed)),
    },
    {
      name: "get_me",
      description: "Query the identity of the current authenticated user (GET /Users/me).",
      method: "GET",
      path: "/Users/me",
      operationId: "getMe",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<User> => client.getMe()),
    },
    {
      name: "update_me",
      description: "Change part of the current authenticated user's data (PATCH /Users/me).",
      method: "PATCH",
      path: "/Users/me",
      operationId: "updateMe",
      inputSchema: userDefinitionSchema,
      handler: (input) =>
        run(userDefinitionSchema, input, async (parsed): Promise<User> => client.updateMe(parsed)),
    },
    {
      name: "replace_me",
      description: "Replace the current authenticated user's full definition (PUT /Users/me).",
      method: "PUT",
      path: "/Users/me",
      operationId: "replaceMe",
      inputSchema: userDefinitionSchema,
      handler: (input) =>
        run(userDefinitionSchema, input, async (parsed): Promise<User> => client.replaceMe(parsed)),
    },
    {
      name: "delete_user",
      description: "Delete a user from the organization (DELETE /Users/{userKey}).",
      method: "DELETE",
      path: "/Users/{userKey}",
      operationId: "deleteUser",
      inputSchema: userKeySchema,
      handler: (input) =>
        run(userKeySchema, input, async (parsed): Promise<void> => client.deleteUser(parsed.userKey)),
    },
    {
      name: "get_user",
      description: "Query one user identity in the organization domain (GET /Users/{userKey}).",
      method: "GET",
      path: "/Users/{userKey}",
      operationId: "getUser",
      inputSchema: userKeySchema,
      handler: (input) =>
        run(userKeySchema, input, async (parsed): Promise<User> => client.getUser(parsed.userKey)),
    },
    {
      name: "update_user",
      description: "Change a limited set of one user's data (PATCH /Users/{userKey}).",
      method: "PATCH",
      path: "/Users/{userKey}",
      operationId: "updateUser",
      inputSchema: userEditSchema,
      handler: (input) =>
        run(userEditSchema, input, async (parsed): Promise<User> =>
          client.updateUser(parsed.userKey, parsed.user)
        ),
    },
    {
      name: "replace_user",
      description: "Replace one user's full definition (PUT /Users/{userKey}).",
      method: "PUT",
      path: "/Users/{userKey}",
      operationId: "replaceUser",
      inputSchema: userEditSchema,
      handler: (input) =>
        run(userEditSchema, input, async (parsed): Promise<User> =>
          client.replaceUser(parsed.userKey, parsed.user)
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
