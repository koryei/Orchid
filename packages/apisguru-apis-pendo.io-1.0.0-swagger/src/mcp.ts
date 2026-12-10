import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Account,
  type AccountStatus,
  type ClientOptions,
  type Comment,
  type EndUserPing,
  type Feature,
  type FeatureStatus,
  type TagGroup,
  type Tags,
  type User,
  type UserRole,
  type Vote,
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

/** Semantic MCP server exposing every operation of the Pendo Feedback API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-pendo.io-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const idSchema = z.number().int().positive().describe("Feedback's numeric resource ID");
const accountStatusSchema = z.enum(["paying", "prospect", "not_paying"]);
const featureStatusSchema = z.enum(["new", "waiting", "planned", "developing", "released", "declined"]);
const userRoleSchema = z.enum(["endUser", "vendorUser"]);
const orderDirSchema = z.enum(["asc", "desc"]);
const tagValueSchema = z.string().min(2);
const tagsSchema = z
  .array(z.union([tagValueSchema, z.record(tagValueSchema.array())]))
  .describe("Tags as plain strings or maps of tag category to tag values");

const emptySchema = z.object({}).strict();

const listAccountsSchema = z
  .object({
    limit: z.number().min(0).optional(),
    start: z.number().min(0).optional(),
    order_dir: orderDirSchema.optional(),
    order_by: z.enum(["churned", "last_seen", "name"]).optional(),
  })
  .strict();

const updateAccountSchema = z
  .object({
    id: idSchema,
    monthly_value: z.number().optional(),
    name: z.string().optional(),
    status: accountStatusSchema.optional(),
  })
  .strict();

const accountIdSchema = z.object({ id: idSchema }).strict();

const tagsBodySchema = z.object({ id: idSchema, tags: tagsSchema }).strict();

const listCommentsSchema = z.object({ case_id: z.number().int() }).strict();

const listFeaturesSchema = z
  .object({
    limit: z.number().min(0).optional(),
    start: z.number().min(0).optional(),
    order_dir: orderDirSchema.optional(),
    is_private: z.boolean().optional(),
    wanted_by: z.number().int().optional(),
    order_by: z
      .enum([
        "title",
        "created_at",
        "updated_at",
        "declined_at",
        "developing_at",
        "planned_at",
        "released_at",
        "waiting_at",
        "deleted_at",
      ])
      .optional(),
    tags: z.string().optional(),
    products: z.string().optional(),
  })
  .strict();

const webhookSubscribeSchema = z
  .object({ event: z.string().optional(), target_url: z.string().optional() })
  .strict();

const webhookUnsubscribeSchema = z.object({ target_url: z.string().optional() }).strict();

const searchFeaturesSchema = z
  .object({
    scope: z.literal("feature"),
    q: z.string().min(1),
    status: featureStatusSchema.optional(),
    tags: z.string().optional(),
    products: z.string().optional(),
  })
  .strict();

const listUsersSchema = z
  .object({
    role: userRoleSchema,
    account: z.number().int().optional(),
    start: z.number().int().min(0).optional(),
    limit: z.number().int().optional(),
    order_by: z.string().optional(),
    order_dir: orderDirSchema.optional(),
  })
  .strict();

const endUserPingSchema = z
  .object({
    account: z
      .object({
        created_at: z.string().optional(),
        external_id: z.string().optional(),
        id: z.string().optional(),
        is_paying: z.boolean().optional(),
        monthly_value: z.number().optional(),
        name: z.string().optional(),
        status: z.string().optional(),
        tags: tagsSchema.optional(),
      })
      .strict()
      .optional(),
    return_url: z.string().optional(),
    user: z
      .object({
        allowed_products: z.array(z.string()).optional(),
        created_at: z.string().optional(),
        email: z.string().optional(),
        full_name: z.string().optional(),
        id: z.string().optional(),
        roles: z.literal("endUser").optional(),
        tags: tagsSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const inviteEndUserSchema = z
  .object({
    account_external_id: z.string().optional(),
    account_name: z.string().optional(),
    account_status: accountStatusSchema,
    email: z.string().optional(),
    full_name: z.string().optional(),
    monthly_value: z.number().optional(),
    send_invite: z.boolean().optional(),
    user_external_id: z.string().optional(),
  })
  .strict();

const inviteVendorUserSchema = z
  .object({
    email: z.string().min(1),
    full_name: z.string().min(1),
    external_id: z.string().optional(),
    permission_group_id: z.number().optional(),
    team: z.string().optional(),
  })
  .strict();

const searchUsersSchema = z
  .object({
    external_id: z.string().optional(),
    email: z.string().optional(),
    role: userRoleSchema.optional(),
  })
  .strict();

const updateUserSchema = z
  .object({
    id: idSchema,
    email: z.string().optional(),
    external_id: z.string().optional(),
    name: z.string().optional(),
    permission_group_id: z.number().optional(),
  })
  .strict();

const vendorUserSchema = z
  .object({
    email: z.string().optional(),
    external_id: z.string().optional(),
    full_name: z.string().optional(),
    permission_group_id: z.number().optional(),
    team: z.string().optional(),
  })
  .strict();

const listVotesSchema = z
  .object({
    user_id: z.number().int().optional(),
    feature_id: z.number().int().optional(),
    positive: z.boolean().optional(),
    negative: z.boolean().optional(),
    offset: z.number().min(0).optional(),
    limit: z.number().min(0).optional(),
  })
  .strict();

const updateVotesSchema = z
  .object({
    user_id: z.string().optional(),
    votes: z
      .array(z.object({ feature_id: z.string().optional(), quantity: z.number().int().optional() }).strict())
      .optional(),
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
      name: "list_accounts",
      description: "Query Account records, optionally sorted or paginated, from GET /accounts.",
      method: "GET",
      path: "/accounts",
      operationId: "listAccounts",
      inputSchema: listAccountsSchema,
      handler: (input) =>
        run(listAccountsSchema, input, async (parsed): Promise<Account[]> => client.listAccounts(parsed)),
    },
    {
      name: "delete_account",
      description: "Remove most traces of an Account from the system via DELETE /accounts/{id}.",
      method: "DELETE",
      path: "/accounts/{id}",
      operationId: "deleteAccount",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed): Promise<Account> => client.deleteAccount(parsed.id)),
    },
    {
      name: "get_account",
      description: "Fetch a single Account by its Feedback ID from GET /accounts/{id}.",
      method: "GET",
      path: "/accounts/{id}",
      operationId: "getAccount",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed): Promise<Account> => client.getAccount(parsed.id)),
    },
    {
      name: "update_account",
      description: "Update an Account's name, status or monthly value via PUT /accounts/{id}.",
      method: "PUT",
      path: "/accounts/{id}",
      operationId: "updateAccount",
      inputSchema: updateAccountSchema,
      handler: (input) =>
        run(updateAccountSchema, input, async (parsed) =>
          client.updateAccount(parsed.id, {
            monthly_value: parsed.monthly_value,
            name: parsed.name,
            status: parsed.status,
          })
        ),
    },
    {
      name: "delete_account_tags",
      description: "Remove all custom tags associated with an Account via DELETE /accounts/{id}/tags.",
      method: "DELETE",
      path: "/accounts/{id}/tags",
      operationId: "deleteAccountTags",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) => client.deleteAccountTags(parsed.id)),
    },
    {
      name: "get_account_tags",
      description: "Read the custom tag groups attached to an Account from GET /accounts/{id}/tags.",
      method: "GET",
      path: "/accounts/{id}/tags",
      operationId: "getAccountTags",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed): Promise<TagGroup[]> => client.getAccountTags(parsed.id)),
    },
    {
      name: "set_account_tags",
      description: "Overwrite the custom tags of an Account via POST /accounts/{id}/tags.",
      method: "POST",
      path: "/accounts/{id}/tags",
      operationId: "setAccountTags",
      inputSchema: tagsBodySchema,
      handler: (input) =>
        run(tagsBodySchema, input, async (parsed) =>
          client.setAccountTags(parsed.id, parsed.tags as Tags)
        ),
    },
    {
      name: "list_comments",
      description: "Fetch Comment records for a case from GET /comments.",
      method: "GET",
      path: "/comments",
      operationId: "listComments",
      inputSchema: listCommentsSchema,
      handler: (input) =>
        run(listCommentsSchema, input, async (parsed): Promise<Comment[]> => client.listComments(parsed)),
    },
    {
      name: "list_features",
      description: "Query Feature records with filters, sorting and pagination from GET /features.",
      method: "GET",
      path: "/features",
      operationId: "listFeatures",
      inputSchema: listFeaturesSchema,
      handler: (input) =>
        run(listFeaturesSchema, input, async (parsed): Promise<Feature[]> => client.listFeatures(parsed)),
    },
    {
      name: "get_feature",
      description: "Fetch a single Feature by ID from GET /features/{id}.",
      method: "GET",
      path: "/features/{id}",
      operationId: "getFeature",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed): Promise<Feature> => client.getFeature(parsed.id)),
    },
    {
      name: "delete_feature_tags",
      description: "Remove all custom tags associated with a Feature via DELETE /features/{id}/tags.",
      method: "DELETE",
      path: "/features/{id}/tags",
      operationId: "deleteFeatureTags",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) => client.deleteFeatureTags(parsed.id)),
    },
    {
      name: "get_feature_tags",
      description: "Read the custom tag groups attached to a Feature from GET /features/{id}/tags.",
      method: "GET",
      path: "/features/{id}/tags",
      operationId: "getFeatureTags",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed): Promise<TagGroup[]> => client.getFeatureTags(parsed.id)),
    },
    {
      name: "set_feature_tags",
      description: "Overwrite the custom tags of a Feature via POST /features/{id}/tags.",
      method: "POST",
      path: "/features/{id}/tags",
      operationId: "setFeatureTags",
      inputSchema: tagsBodySchema,
      handler: (input) =>
        run(tagsBodySchema, input, async (parsed) =>
          client.setFeatureTags(parsed.id, parsed.tags as Tags)
        ),
    },
    {
      name: "health_check_ping",
      description: "Unauthenticated health probe of the API and load balancers at GET /health-check/ping.",
      method: "GET",
      path: "/health-check/ping",
      operationId: "healthCheckPing",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.healthCheckPing()),
    },
    {
      name: "subscribe_webhook",
      description: "Subscribe a target URL to Feature webhook events via POST /hooks.",
      method: "POST",
      path: "/hooks",
      operationId: "subscribeWebhook",
      inputSchema: webhookSubscribeSchema,
      handler: (input) =>
        run(webhookSubscribeSchema, input, async (parsed) => client.subscribeWebhook(parsed)),
    },
    {
      name: "unsubscribe_webhook",
      description: "Unsubscribe a target URL from webhooks via POST /hooks/unsubscribe.",
      method: "POST",
      path: "/hooks/unsubscribe",
      operationId: "unsubscribeWebhook",
      inputSchema: webhookUnsubscribeSchema,
      handler: (input) =>
        run(webhookUnsubscribeSchema, input, async (parsed) => client.unsubscribeWebhook(parsed)),
    },
    {
      name: "search_features",
      description: "Search Feature records by term, status, tags or products from GET /search.",
      method: "GET",
      path: "/search",
      operationId: "searchFeatures",
      inputSchema: searchFeaturesSchema,
      handler: (input) =>
        run(searchFeaturesSchema, input, async (parsed): Promise<Feature[]> => client.searchFeatures(parsed)),
    },
    {
      name: "list_users",
      description: "Fetch User records by role, with optional account filter and pagination, from GET /users.",
      method: "GET",
      path: "/users",
      operationId: "listUsers",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(listUsersSchema, input, async (parsed): Promise<User[]> =>
          client.listUsers({ ...parsed, role: parsed.role as UserRole })
        ),
    },
    {
      name: "ping_end_user",
      description: "Create or update an EndUser and Account in one call via POST /users.",
      method: "POST",
      path: "/users",
      operationId: "pingEndUser",
      inputSchema: endUserPingSchema,
      handler: (input) =>
        run(endUserPingSchema, input, async (parsed) =>
          client.pingEndUser(parsed as EndUserPing)
        ),
    },
    {
      name: "invite_end_user",
      description: "Invite an EndUser (customer) with an optional account via POST /users/invite_end_user.",
      method: "POST",
      path: "/users/invite_end_user",
      operationId: "inviteEndUser",
      inputSchema: inviteEndUserSchema,
      handler: (input) =>
        run(inviteEndUserSchema, input, async (parsed) =>
          client.inviteEndUser({
            ...parsed,
            account_status: parsed.account_status as AccountStatus,
          })
        ),
    },
    {
      name: "invite_vendor_user",
      description: "Invite a VendorUser (team member) via POST /users/invite_vendor_user.",
      method: "POST",
      path: "/users/invite_vendor_user",
      operationId: "inviteVendorUser",
      inputSchema: inviteVendorUserSchema,
      handler: (input) =>
        run(inviteVendorUserSchema, input, async (parsed) => client.inviteVendorUser(parsed)),
    },
    {
      name: "search_users",
      description: "Find a User by external ID or email address from GET /users/search.",
      method: "GET",
      path: "/users/search",
      operationId: "searchUsers",
      inputSchema: searchUsersSchema,
      handler: (input) =>
        run(searchUsersSchema, input, async (parsed): Promise<User> => client.searchUsers(parsed)),
    },
    {
      name: "delete_user",
      description: "Remove most traces of a User from the system via DELETE /users/{id}.",
      method: "DELETE",
      path: "/users/{id}",
      operationId: "deleteUser",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed): Promise<User> => client.deleteUser(parsed.id)),
    },
    {
      name: "get_user",
      description: "Fetch a single User record by ID from GET /users/{id}.",
      method: "GET",
      path: "/users/{id}",
      operationId: "getUser",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed): Promise<User> => client.getUser(parsed.id)),
    },
    {
      name: "update_user",
      description: "Update a User's email, external ID, name or permission group via PUT /users/{id}.",
      method: "PUT",
      path: "/users/{id}",
      operationId: "updateUser",
      inputSchema: updateUserSchema,
      handler: (input) =>
        run(updateUserSchema, input, async (parsed): Promise<User> =>
          client.updateUser(parsed.id, {
            email: parsed.email,
            external_id: parsed.external_id,
            name: parsed.name,
            permission_group_id: parsed.permission_group_id,
          })
        ),
    },
    {
      name: "delete_user_tags",
      description: "Remove all custom tags associated with a User via DELETE /users/{id}/tags.",
      method: "DELETE",
      path: "/users/{id}/tags",
      operationId: "deleteUserTags",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed) => client.deleteUserTags(parsed.id)),
    },
    {
      name: "get_user_tags",
      description: "Read the custom tag groups attached to a User from GET /users/{id}/tags.",
      method: "GET",
      path: "/users/{id}/tags",
      operationId: "getUserTags",
      inputSchema: accountIdSchema,
      handler: (input) =>
        run(accountIdSchema, input, async (parsed): Promise<TagGroup[]> => client.getUserTags(parsed.id)),
    },
    {
      name: "set_user_tags",
      description: "Overwrite the custom tags of a User via POST /users/{id}/tags.",
      method: "POST",
      path: "/users/{id}/tags",
      operationId: "setUserTags",
      inputSchema: tagsBodySchema,
      handler: (input) =>
        run(tagsBodySchema, input, async (parsed) => client.setUserTags(parsed.id, parsed.tags as Tags)),
    },
    {
      name: "upsert_vendor_user",
      description: "Create or update a team member by external ID via POST /vendor_users.",
      method: "POST",
      path: "/vendor_users",
      operationId: "upsertVendorUser",
      inputSchema: vendorUserSchema,
      handler: (input) =>
        run(vendorUserSchema, input, async (parsed) => client.upsertVendorUser(parsed)),
    },
    {
      name: "list_votes",
      description: "Query Vote records filtered by user, feature or polarity from GET /votes.",
      method: "GET",
      path: "/votes",
      operationId: "listVotes",
      inputSchema: listVotesSchema,
      handler: (input) =>
        run(listVotesSchema, input, async (parsed): Promise<Vote[]> => client.listVotes(parsed)),
    },
    {
      name: "update_votes",
      description: "Update the votes of a User, subscribing or unsubscribing per quantity, via POST /votes.",
      method: "POST",
      path: "/votes",
      operationId: "updateVotes",
      inputSchema: updateVotesSchema,
      handler: (input) =>
        run(updateVotesSchema, input, async (parsed) => client.updateVotes(parsed)),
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

export type { ClientOptions, FeatureStatus };
