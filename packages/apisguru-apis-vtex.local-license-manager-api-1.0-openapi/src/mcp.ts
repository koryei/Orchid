import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CreatenewappkeyResponse,
  type CreateUserResponse,
  type ListRolesResponse,
  type ListUsersResponse,
  type StoreItems,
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

/** Semantic MCP server exposing every operation of the VTEX License Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-license-manager-api-1.0-openapi";
const SERVER_VERSION = "1.0";

const pagedSchema = z
  .object({
    numItems: z.number().int().positive().optional().describe("Number of items in the returned page"),
    pageNumber: z.number().int().positive().optional().describe("Which page from the whole list will be returned"),
    sort: z.string().min(1).optional().describe("Field the list will be sorted by"),
    sortType: z.enum(["ASC", "DSC"]).optional().describe("Sorting order: ASC or DSC"),
    contentType: z.string().min(1).optional().describe("Media type of the request body"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const createUserSchema = z
  .object({
    email: z.string().email().describe("Email of the user"),
    name: z.string().min(1).describe("Name of the user"),
  })
  .strict();

const userSchema = z
  .object({
    userId: z.string().min(1).describe("ID from queried user"),
    contentType: z.string().min(1).optional().describe("Media type of the request body"),
  })
  .strict();

const putRolesSchema = z
  .object({
    userId: z.string().min(1).describe("ID corresponding to the user"),
    roleIds: z.array(z.number().int()).min(1).describe("List of roles' IDs to add to the user or application key"),
  })
  .strict();

const removeRoleSchema = z
  .object({
    userId: z.string().min(1).describe("ID corresponding to the user"),
    roleId: z.string().min(1).describe("ID of the role which will be removed from the user"),
    contentType: z.string().min(1).optional().describe("Media type of the request body"),
  })
  .strict();

const createAppKeySchema = z
  .object({
    label: z.string().min(1).describe("Label for application key"),
  })
  .strict();

const updateAppKeySchema = z
  .object({
    id: z.string().min(1).describe("ID from the appKey which will be updated"),
    isActive: z.boolean().describe("If the application key should be active or inactive"),
  })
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_list_users",
      description:
        "Returns a paged list of registered users. `numItems` defines the page size and `sort`/`sortType` control ordering.",
      method: "GET",
      path: "/api/license-manager/site/pvt/logins/list/paged",
      operationId: "GetListUsers",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(
          pagedSchema,
          input,
          async (parsed): Promise<ListUsersResponse> =>
            client.getListUsers({
              numItems: parsed.numItems,
              pageNumber: parsed.pageNumber,
              sort: parsed.sort,
              sortType: parsed.sortType,
              contentType: parsed.contentType,
            })
        ),
    },
    {
      name: "get_list_roles",
      description:
        "Returns a paged list of available roles. `numItems` defines the page size and `sort`/`sortType` control ordering.",
      method: "GET",
      path: "/api/license-manager/site/pvt/roles/list/paged",
      operationId: "GetListRoles",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(
          pagedSchema,
          input,
          async (parsed): Promise<ListRolesResponse> =>
            client.getListRoles({
              numItems: parsed.numItems,
              pageNumber: parsed.pageNumber,
              sort: parsed.sort,
              sortType: parsed.sortType,
              contentType: parsed.contentType,
            })
        ),
    },
    {
      name: "create_user",
      description: "Creates a user from a mandatory email and an optional name, returning the generated `userId`.",
      method: "POST",
      path: "/api/license-manager/users",
      operationId: "CreateUser",
      inputSchema: createUserSchema,
      handler: (input) =>
        run(
          createUserSchema,
          input,
          async (parsed): Promise<CreateUserResponse> =>
            client.createUser({ email: parsed.email, name: parsed.name })
        ),
    },
    {
      name: "get_user",
      description: "Gets a user from the database using the `userId` as the identifier.",
      method: "GET",
      path: "/api/license-manager/users/{userId}",
      operationId: "GetUser",
      inputSchema: userSchema,
      handler: (input) =>
        run(
          userSchema,
          input,
          async (parsed): Promise<CreateUserResponse> =>
            client.getUser({ userId: parsed.userId, contentType: parsed.contentType })
        ),
    },
    {
      name: "get_roles_by_user",
      description: "Gets the roles of a particular user or application key.",
      method: "GET",
      path: "/api/license-manager/users/{userId}/roles",
      operationId: "GetRolesbyUser",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed) =>
          client.getRolesByUser({ userId: parsed.userId, contentType: parsed.contentType })
        ),
    },
    {
      name: "put_roles_in_user",
      description: "Adds roles to a user or application key by specifying the list of roles' IDs.",
      method: "PUT",
      path: "/api/license-manager/users/{userId}/roles",
      operationId: "PutRolesinUser",
      inputSchema: putRolesSchema,
      handler: (input) =>
        run(putRolesSchema, input, async (parsed): Promise<string> => {
          await client.putRolesInUser({ userId: parsed.userId, roleIds: parsed.roleIds });
          return "Roles added";
        }),
    },
    {
      name: "remove_role_from_user",
      description: "Removes a single role from a specific user or application key. Returns 204 with an empty body.",
      method: "DELETE",
      path: "/api/license-manager/users/{userId}/roles/{roleId}",
      operationId: "RemoveRolefromUser",
      inputSchema: removeRoleSchema,
      handler: (input) =>
        run(removeRoleSchema, input, async (parsed): Promise<string> => {
          await client.removeRoleFromUser({
            userId: parsed.userId,
            roleId: parsed.roleId,
            contentType: parsed.contentType,
          });
          return "Role removed";
        }),
    },
    {
      name: "get_account",
      description: "Retrieves account information such as company and sponsor details, stores, licenses and appTokens.",
      method: "GET",
      path: "/api/vlm/account",
      operationId: "GetAccount",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getAccount()),
    },
    {
      name: "get_by_account",
      description: "Gets the stores and respective hosts of the account.",
      method: "GET",
      path: "/api/vlm/account/stores",
      operationId: "GetByAccount",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<readonly StoreItems[]> => client.getByAccount()),
    },
    {
      name: "get_app_keys_from_account",
      description: "Gets all application keys from an account.",
      method: "GET",
      path: "/api/vlm/appkeys",
      operationId: "Getappkeysfromaccount",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getAppKeysFromAccount()),
    },
    {
      name: "create_new_app_key",
      description: "Creates a new pair of `appKey` and `appToken` for the account.",
      method: "POST",
      path: "/api/vlm/appkeys",
      operationId: "Createnewappkey",
      inputSchema: createAppKeySchema,
      handler: (input) =>
        run(
          createAppKeySchema,
          input,
          async (parsed): Promise<CreatenewappkeyResponse> => client.createNewAppKey({ label: parsed.label })
        ),
    },
    {
      name: "update_app_key",
      description: "Activates or deactivates an `appKey` by its ID.",
      method: "PUT",
      path: "/api/vlm/appkeys/{id}",
      operationId: "Updateappkey",
      inputSchema: updateAppKeySchema,
      handler: (input) =>
        run(updateAppKeySchema, input, async (parsed): Promise<string> => {
          await client.updateAppkey({ id: parsed.id, body: { isActive: parsed.isActive } });
          return "App key updated";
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
