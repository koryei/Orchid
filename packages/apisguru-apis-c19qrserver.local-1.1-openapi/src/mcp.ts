/**
 * Semantic MCP (Model Context Protocol) server surface for the COVID-19
 * Contact Tracing QRCode Signin Server API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link C19Client}.
 */
import { z } from "zod";
import { C19Client } from "./client";

/** A single MCP tool exposing one API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: C19Client) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: C19Client) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: C19Client): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const signinId = z.number().int().describe("The ID of the signin record");
const userId = z.number().int().describe("The ID of the user record");

const email = z.string().email().max(320).describe("Email address");
const password = z.string().min(1).max(256).describe("Password");
const guid = z.string().min(1).max(128).describe("Password reset code");

const loginPayload = z
  .object({
    email: email.optional(),
    password: password.optional(),
    source: z.enum(["iOS", "android", "web"]).optional().describe("Client platform"),
  })
  .strict();

const changePasswordPayload = z
  .object({
    old_password: password.optional(),
    password: password.optional(),
  })
  .strict();

const requestPasswordResetPayload = z.object({ email: email.optional() }).strict();

const passwordResetPayload = z.object({ guid: guid.optional(), password: password.optional() }).strict();

const createUserPayload = z
  .object({
    name: z.string().min(1).max(256).optional().describe("The name of the user record"),
    email: email.optional(),
    admin: z.boolean().optional().describe("Grant admin privileges"),
    read_only: z.boolean().optional().describe("Reserved for a future read-only mode"),
  })
  .strict();

const signinBody = z
  .object({
    id: z.number().int().optional().describe("The record id"),
    name: z.string().min(1).max(256).describe("The person's name"),
    phone: z.string().min(1).max(64).describe("The person's phone number"),
    email: email.optional(),
    dt: z.number().nonnegative().optional().describe("Scan time, seconds since 1/1/1970 (GMT)"),
  })
  .strict();

const signinsQuery = z
  .object({
    less_than: z.number().int().optional().describe("Return signins with IDs less than this value"),
    return_count: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Return this many objects (1-100, default 100)"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "login",
    description: "Submit your email and password to get an API token. No token header is required.",
    method: "POST",
    path: "/login",
    inputSchema: loginPayload,
    handler: (input, client) => client.login(input),
  }),
  defineTool({
    name: "logout",
    description: "Log out by deleting your token off the server.",
    method: "POST",
    path: "/logout",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.logout(),
  }),
  defineTool({
    name: "change_password",
    description: "Change your password by passing the old and the new password.",
    method: "POST",
    path: "/changePassword",
    inputSchema: changePasswordPayload,
    handler: (input, client) => client.changePassword(input),
  }),
  defineTool({
    name: "request_password_reset",
    description: "Request a password reset code on behalf of a user who forgot their password.",
    method: "POST",
    path: "/requestPasswordReset",
    inputSchema: requestPasswordResetPayload,
    handler: (input, client) => client.requestPasswordReset(input),
  }),
  defineTool({
    name: "verify_password_change",
    description: "Reset a forgotten password by submitting the reset code together with the new password.",
    method: "POST",
    path: "/verifyPasswordChange",
    inputSchema: passwordResetPayload,
    handler: (input, client) => client.verifyPasswordChange(input),
  }),
  defineTool({
    name: "create_signin",
    description: "Create a new signin record for a visitor entering the premises.",
    method: "POST",
    path: "/signin",
    inputSchema: signinBody,
    handler: (input, client) => client.createSignin(input),
  }),
  defineTool({
    name: "list_signins",
    description: "List signin objects sorted by signin ID descending, with cursor and count paging.",
    method: "GET",
    path: "/signins",
    inputSchema: signinsQuery,
    handler: (input, client) => client.listSignins(input),
  }),
  defineTool({
    name: "get_signin",
    description: "Retrieve the information associated with a signin record.",
    method: "GET",
    path: "/signin/{signinId}",
    inputSchema: z.object({ signinId }).strict(),
    handler: (input, client) => client.getSignin(input.signinId),
  }),
  defineTool({
    name: "update_signin",
    description: "Update an existing signin record.",
    method: "PUT",
    path: "/signin/{signinId}",
    inputSchema: z.object({ signinId, body: signinBody }).strict(),
    handler: (input, client) => client.updateSignin(input.signinId, input.body),
  }),
  defineTool({
    name: "delete_signin",
    description: "Delete a signin record.",
    method: "DELETE",
    path: "/signin/{signinId}",
    inputSchema: z.object({ signinId }).strict(),
    handler: (input, client) => client.deleteSignin(input.signinId),
  }),
  defineTool({
    name: "create_user",
    description: "Create a team member (user) record.",
    method: "POST",
    path: "/user",
    inputSchema: createUserPayload,
    handler: (input, client) => client.createUser(input),
  }),
  defineTool({
    name: "list_users",
    description: "Retrieve the information associated with all team members' user records.",
    method: "GET",
    path: "/users",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.listUsers(),
  }),
  defineTool({
    name: "get_user",
    description: "Retrieve the information associated with a team member's user record.",
    method: "GET",
    path: "/user/{userId}",
    inputSchema: z.object({ userId }).strict(),
    handler: (input, client) => client.getUser(input.userId),
  }),
  defineTool({
    name: "delete_user",
    description: "Delete a team member's user record, invalidating its sessions and reset tokens.",
    method: "DELETE",
    path: "/user/{userId}",
    inputSchema: z.object({ userId }).strict(),
    handler: (input, client) => client.deleteUser(input.userId),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: C19Client): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
