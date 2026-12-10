import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Account,
  type Admin,
  type ClientOptions,
  type Empty,
  type ListAccountsResponse,
  type ListInvitationsResponse,
  type ListLocationAdminsResponse,
  type TransferLocationRequest,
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-mybusinessaccountmanagement-v1-openapi";
const SERVER_VERSION = "0.0.1";

const resourceNameSchema = z
  .string()
  .min(1)
  .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), {
    message: "Path traversal segments are not allowed",
  })
  .describe("Resource name, e.g. accounts/123 or locations/456/admins/789");

const accountSchema = z
  .object({
    accountName: z.string().optional().describe("The name of the account"),
    name: z.string().optional().describe("Immutable resource name: accounts/{account_id}"),
    primaryOwner: z.string().optional().describe("Primary owner resource name: accounts/{account_id}"),
    type: z
      .enum(["ACCOUNT_TYPE_UNSPECIFIED", "PERSONAL", "LOCATION_GROUP", "USER_GROUP", "ORGANIZATION"])
      .optional()
      .describe("Type of the account"),
  })
  .strict();

const adminSchema = z
  .object({
    account: z.string().optional().describe("Account resource name this admin refers to"),
    admin: z.string().optional().describe("Invitee email address or admin display name"),
    name: z.string().optional().describe("Immutable resource name of the admin"),
    role: z
      .enum(["ADMIN_ROLE_UNSPECIFIED", "PRIMARY_OWNER", "OWNER", "MANAGER", "SITE_MANAGER"])
      .optional()
      .describe("Role the admin uses with the account or location"),
  })
  .strict();

const listAccountsSchema = z
  .object({
    filter: z.string().optional().describe("Filter constraining the accounts returned, e.g. type=USER_GROUP"),
    pageSize: z.number().int().min(1).max(20).optional().describe("How many accounts to fetch per page"),
    pageToken: z.string().optional().describe("Token for the next page of accounts"),
    parentAccount: z
      .string()
      .optional()
      .describe("Resource name of the account whose directly accessible accounts are listed"),
  })
  .strict();

const createAccountSchema = z.object({ body: accountSchema }).strict();

const getAccountSchema = z.object({ name: resourceNameSchema }).strict();

const deleteAdminSchema = z.object({ name: resourceNameSchema }).strict();

const patchAdminSchema = z
  .object({
    name: resourceNameSchema,
    body: adminSchema,
    updateMask: z.string().optional().describe("Fields to update; the only editable field is role"),
    validateOnly: z.boolean().optional().describe("Validate the request without applying it"),
  })
  .strict();

const acceptInvitationSchema = z.object({ name: resourceNameSchema }).strict();

const declineInvitationSchema = z.object({ name: resourceNameSchema }).strict();

const transferLocationSchema = z
  .object({
    name: resourceNameSchema,
    body: z
      .object({
        destinationAccount: z.string().min(1).describe("Destination account resource name: accounts/{account}"),
      })
      .strict(),
  })
  .strict();

const listLocationAdminsSchema = z.object({ parent: resourceNameSchema }).strict();

const createLocationAdminSchema = z.object({ parent: resourceNameSchema, body: adminSchema }).strict();

const listInvitationsSchema = z
  .object({
    parent: resourceNameSchema,
    filter: z.string().optional().describe("Filter on the Invitation.target_type field"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
      name: "accounts_list",
      description: "List all accounts the authenticated user can access (GET /v1/accounts).",
      method: "GET",
      path: "/v1/accounts",
      operationId: "mybusinessaccountmanagement.accounts.list",
      inputSchema: listAccountsSchema,
      handler: (input) =>
        run(listAccountsSchema, input, async (parsed): Promise<ListAccountsResponse> => client.listAccounts(parsed)),
    },
    {
      name: "accounts_create",
      description: "Create an account under the given parent account (POST /v1/accounts).",
      method: "POST",
      path: "/v1/accounts",
      operationId: "mybusinessaccountmanagement.accounts.create",
      inputSchema: createAccountSchema,
      handler: (input) =>
        run(createAccountSchema, input, async (parsed): Promise<Account> => client.createAccount(parsed.body)),
    },
    {
      name: "accounts_get",
      description: "Fetch a single account by resource name (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "mybusinessaccountmanagement.accounts.get",
      inputSchema: getAccountSchema,
      handler: (input) =>
        run(getAccountSchema, input, async (parsed): Promise<Account> => client.getAccount(parsed.name)),
    },
    {
      name: "locations_admins_delete",
      description: "Remove an admin from a location (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "mybusinessaccountmanagement.locations.admins.delete",
      inputSchema: deleteAdminSchema,
      handler: (input) =>
        run(deleteAdminSchema, input, async (parsed): Promise<Empty> => client.deleteAdmin(parsed.name)),
    },
    {
      name: "locations_admins_patch",
      description: "Update the role of a location admin (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "mybusinessaccountmanagement.locations.admins.patch",
      inputSchema: patchAdminSchema,
      handler: (input) =>
        run(patchAdminSchema, input, async (parsed): Promise<Admin> =>
          client.patchAdmin(parsed.name, parsed.body, {
            updateMask: parsed.updateMask,
            validateOnly: parsed.validateOnly,
          })
        ),
    },
    {
      name: "accounts_invitations_accept",
      description: "Accept a pending invitation (POST /v1/{name}:accept).",
      method: "POST",
      path: "/v1/{name}:accept",
      operationId: "mybusinessaccountmanagement.accounts.invitations.accept",
      inputSchema: acceptInvitationSchema,
      handler: (input) =>
        run(acceptInvitationSchema, input, async (parsed): Promise<Empty> => client.acceptInvitation(parsed.name)),
    },
    {
      name: "accounts_invitations_decline",
      description: "Decline a pending invitation (POST /v1/{name}:decline).",
      method: "POST",
      path: "/v1/{name}:decline",
      operationId: "mybusinessaccountmanagement.accounts.invitations.decline",
      inputSchema: declineInvitationSchema,
      handler: (input) =>
        run(declineInvitationSchema, input, async (parsed): Promise<Empty> => client.declineInvitation(parsed.name)),
    },
    {
      name: "locations_transfer",
      description: "Transfer a location to another account (POST /v1/{name}:transfer).",
      method: "POST",
      path: "/v1/{name}:transfer",
      operationId: "mybusinessaccountmanagement.locations.transfer",
      inputSchema: transferLocationSchema,
      handler: (input) =>
        run(transferLocationSchema, input, async (parsed): Promise<Empty> =>
          client.transferLocation(parsed.name, parsed.body as TransferLocationRequest)
        ),
    },
    {
      name: "locations_admins_list",
      description: "List all admins of a location (GET /v1/{parent}/admins).",
      method: "GET",
      path: "/v1/{parent}/admins",
      operationId: "mybusinessaccountmanagement.locations.admins.list",
      inputSchema: listLocationAdminsSchema,
      handler: (input) =>
        run(listLocationAdminsSchema, input, async (parsed): Promise<ListLocationAdminsResponse> =>
          client.listLocationAdmins(parsed.parent)
        ),
    },
    {
      name: "locations_admins_create",
      description: "Invite a user as an admin of a location (POST /v1/{parent}/admins).",
      method: "POST",
      path: "/v1/{parent}/admins",
      operationId: "mybusinessaccountmanagement.locations.admins.create",
      inputSchema: createLocationAdminSchema,
      handler: (input) =>
        run(createLocationAdminSchema, input, async (parsed): Promise<Admin> =>
          client.createLocationAdmin(parsed.parent, parsed.body)
        ),
    },
    {
      name: "accounts_invitations_list",
      description: "List pending invitations for an account (GET /v1/{parent}/invitations).",
      method: "GET",
      path: "/v1/{parent}/invitations",
      operationId: "mybusinessaccountmanagement.accounts.invitations.list",
      inputSchema: listInvitationsSchema,
      handler: (input) =>
        run(listInvitationsSchema, input, async (parsed): Promise<ListInvitationsResponse> =>
          client.listInvitations(parsed.parent, { filter: parsed.filter })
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
