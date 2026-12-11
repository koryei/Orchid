import { z } from "zod";
import { ApiError, ApiManagementClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every user operation of Azure API Management. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-19";
const SERVER_VERSION = "0.0.1";
const SERVICE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USER_PATH = `${SERVICE_PATH}/users/{userId}`;

const resourceSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Azure resource group name"),
    serviceName: z.string().min(1).describe("API Management service instance name"),
  })
  .strict();

const userSchema = resourceSchema.extend({ userId: z.string().min(1).describe("User identifier") }).strict();

const listSchema = resourceSchema
  .extend({
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
    expandGroups: z.boolean().optional().describe("Include detailed group information"),
  })
  .strict();

const userListSchema = userSchema
  .extend({
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  })
  .strict();

const bodySchema = userSchema.extend({ body: z.record(z.unknown()).describe("JSON request payload") }).strict();

const createSchema = bodySchema
  .extend({
    notify: z.boolean().optional().describe("Send an Email notification to the user"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const updateSchema = bodySchema.extend({ ifMatch: z.string().min(1).describe("ETag for optimistic concurrency") }).strict();

const deleteSchema = userSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag for optimistic concurrency"),
    deleteSubscriptions: z.boolean().optional().describe("Also delete the user subscriptions"),
    notify: z.boolean().optional().describe("Send an account closed Email notification"),
    appType: z.string().min(1).optional().describe("Client application type"),
  })
  .strict();

const subscriptionSchema = userSchema.extend({ sid: z.string().min(1).describe("Subscription entity id") }).strict();

const confirmSchema = userSchema.extend({ appType: z.string().min(1).optional().describe("Client application type") }).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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

function tool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  inputSchema: Schema,
  handler: (input: unknown) => Promise<McpToolResult>
): McpTool<Schema> {
  return { ...meta, inputSchema, handler };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "list_users",
        description: "List registered users of the API Management service.",
        method: "GET",
        path: `${SERVICE_PATH}/users`,
        operationId: "User_ListByService",
      },
      listSchema,
      (input) => run(listSchema, input, (p) => client.listUsers(p))
    ),
    tool(
      {
        name: "get_user_entity_tag",
        description: "Get the ETag entity state of one user.",
        method: "HEAD",
        path: USER_PATH,
        operationId: "User_GetEntityTag",
      },
      userSchema,
      (input) => run(userSchema, input, (p) => client.getUserEntityTag(p))
    ),
    tool(
      {
        name: "get_user",
        description: "Get the details of one user.",
        method: "GET",
        path: USER_PATH,
        operationId: "User_Get",
      },
      userSchema,
      (input) => run(userSchema, input, (p) => client.getUser(p))
    ),
    tool(
      {
        name: "create_or_update_user",
        description: "Create or update a user.",
        method: "PUT",
        path: USER_PATH,
        operationId: "User_CreateOrUpdate",
      },
      createSchema,
      (input) =>
        run(createSchema, input, (p): Promise<JsonObject> =>
          client.createOrUpdateUser({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            serviceName: p.serviceName,
            userId: p.userId,
            body: p.body,
            notify: p.notify,
            ifMatch: p.ifMatch,
          })
        )
    ),
    tool(
      {
        name: "update_user",
        description: "Update the details of one user.",
        method: "PATCH",
        path: USER_PATH,
        operationId: "User_Update",
      },
      updateSchema,
      (input) =>
        run(updateSchema, input, (p): Promise<JsonObject> =>
          client.updateUser({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            serviceName: p.serviceName,
            userId: p.userId,
            body: p.body,
            ifMatch: p.ifMatch,
          })
        )
    ),
    tool(
      {
        name: "delete_user",
        description: "Delete one user, optionally deleting their subscriptions.",
        method: "DELETE",
        path: USER_PATH,
        operationId: "User_Delete",
      },
      deleteSchema,
      (input) =>
        run(deleteSchema, input, (p): Promise<void> =>
          client.deleteUser({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            serviceName: p.serviceName,
            userId: p.userId,
            ifMatch: p.ifMatch,
            deleteSubscriptions: p.deleteSubscriptions,
            notify: p.notify,
            appType: p.appType,
          })
        )
    ),
    tool(
      {
        name: "generate_sso_url",
        description: "Retrieve a developer portal single sign-on redirection URL for a user.",
        method: "POST",
        path: `${USER_PATH}/generateSsoUrl`,
        operationId: "User_GenerateSsoUrl",
      },
      userSchema,
      (input) => run(userSchema, input, (p) => client.generateSsoUrl(p))
    ),
    tool(
      {
        name: "list_user_groups",
        description: "List all groups of one user.",
        method: "GET",
        path: `${USER_PATH}/groups`,
        operationId: "UserGroup_List",
      },
      userListSchema,
      (input) => run(userListSchema, input, (p) => client.listUserGroups(p))
    ),
    tool(
      {
        name: "list_user_subscriptions",
        description: "List the subscriptions of one user.",
        method: "GET",
        path: `${USER_PATH}/subscriptions`,
        operationId: "UserSubscription_List",
      },
      userListSchema,
      (input) => run(userListSchema, input, (p) => client.listUserSubscriptions(p))
    ),
    tool(
      {
        name: "get_user_subscription",
        description: "Get one subscription associated with a user.",
        method: "GET",
        path: `${USER_PATH}/subscriptions/{sid}`,
        operationId: "UserSubscription_Get",
      },
      subscriptionSchema,
      (input) => run(subscriptionSchema, input, (p) => client.getUserSubscription(p))
    ),
    tool(
      {
        name: "list_user_identities",
        description: "List all identities of one user.",
        method: "GET",
        path: `${USER_PATH}/identities`,
        operationId: "UserIdentities_List",
      },
      userSchema,
      (input) => run(userSchema, input, (p) => client.listUserIdentities(p))
    ),
    tool(
      {
        name: "get_shared_access_token",
        description: "Get the shared access authorization token for a user.",
        method: "POST",
        path: `${USER_PATH}/token`,
        operationId: "User_GetSharedAccessToken",
      },
      bodySchema,
      (input) => run(bodySchema, input, (p) => client.getSharedAccessToken(p))
    ),
    tool(
      {
        name: "send_password_confirmation",
        description: "Send the password confirmation notification to a user.",
        method: "POST",
        path: `${USER_PATH}/confirmations/password/send`,
        operationId: "UserConfirmationPassword_Send",
      },
      confirmSchema,
      (input) => run(confirmSchema, input, (p) => client.sendPasswordConfirmation(p))
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());

export type { ClientOptions };
