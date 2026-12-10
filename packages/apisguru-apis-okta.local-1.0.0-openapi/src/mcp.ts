import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ChangePasswordBody,
  type ChangeRecoveryQuestionBody,
  type ClientOptions,
  type CreateUserBody,
  type OktaResource,
  type RecoveryCredentialBody,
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

/** Semantic MCP server exposing every operation of the Okta User API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-okta.local-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const userId = z.string().min(1).describe("Okta user id or login, e.g. 00u1abcdEFGH2ijkl3m4");
const booleanFlag = z.boolean().optional();

const findUserSchema = z
  .object({
    q: z.string().min(1).optional().describe("Search expression, e.g. profile.login eq \"a@b.c\""),
  })
  .strict();

const createUserInGroupSchema = z
  .object({
    activate: booleanFlag.describe("Activate the user immediately (query parameter)"),
    groupIds: z.array(z.string().min(1)).optional().describe("Groups the new user joins"),
    profile: z
      .object({
        email: z.string().min(1).optional(),
        firstName: z.string().min(1).optional(),
        lastName: z.string().min(1).optional(),
        login: z.string().min(1).optional(),
      })
      .strict()
      .optional()
      .describe("User profile attributes"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const userIdOnlySchema = z.object({ userId }).strict();

const setRecoveryCredentialSchema = z
  .object({
    userId,
    question: z.string().min(1).optional().describe("Recovery question"),
    answer: z.string().min(1).optional().describe("Recovery answer"),
  })
  .strict();

const changePasswordSchema = z
  .object({
    userId,
    oldPassword: z.string().min(1).optional().describe("Current password value"),
    newPassword: z.string().min(1).optional().describe("New password value"),
  })
  .strict();

const changeRecoveryQuestionSchema = z
  .object({
    userId,
    password: z.string().min(1).optional().describe("Current password value"),
    question: z.string().min(1).optional().describe("New recovery question"),
    answer: z.string().min(1).optional().describe("New recovery answer"),
  })
  .strict();

const forgotPasswordSchema = z
  .object({
    userId,
    sendEmail: booleanFlag.describe("Email the one-time code to the user"),
  })
  .strict();

const activateUserSchema = z
  .object({
    userId,
    sendEmail: booleanFlag.describe("Email the activation link to the user"),
  })
  .strict();

const setTempPasswordSchema = z
  .object({
    userId,
    tempPassword: booleanFlag.describe("Return the generated temporary password"),
  })
  .strict();

const resetPasswordSchema = z
  .object({
    userId,
    sendEmail: booleanFlag.describe("Email the reset link to the user"),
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
      name: "find_user",
      description: "Find users matching a search expression from GET /api/v1/users.",
      method: "GET",
      path: "/api/v1/users",
      operationId: "findUser",
      inputSchema: findUserSchema,
      handler: (input) =>
        run(findUserSchema, input, async (parsed): Promise<OktaResource[]> =>
          client.findUser({ q: parsed.q })
        ),
    },
    {
      name: "create_user_in_group",
      description: "Create a user, optionally inside groups, from POST /api/v1/users.",
      method: "POST",
      path: "/api/v1/users",
      operationId: "createUserInGroup",
      inputSchema: createUserInGroupSchema,
      handler: (input) =>
        run(createUserInGroupSchema, input, async (parsed): Promise<OktaResource> => {
          const body: CreateUserBody = {};
          if (parsed.groupIds !== undefined) {
            body.groupIds = parsed.groupIds;
          }
          if (parsed.profile !== undefined) {
            body.profile = parsed.profile;
          }
          return client.createUserInGroup(body, { activate: parsed.activate });
        }),
    },
    {
      name: "get_current_user",
      description: "Get the caller's own user record from GET /api/v1/users/me.",
      method: "GET",
      path: "/api/v1/users/me",
      operationId: "getCurrentUser",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OktaResource> => client.getCurrentUser()),
    },
    {
      name: "get_user",
      description: "Get a single user by id from GET /api/v1/users/{userId}.",
      method: "GET",
      path: "/api/v1/users/{userId}",
      operationId: "getUser",
      inputSchema: userIdOnlySchema,
      handler: (input) =>
        run(userIdOnlySchema, input, async (parsed): Promise<OktaResource> =>
          client.getUser(parsed.userId)
        ),
    },
    {
      name: "set_recovery_credential",
      description: "Set a user's recovery question/answer from PUT /api/v1/users/{userId}.",
      method: "PUT",
      path: "/api/v1/users/{userId}",
      operationId: "setRecoveryCredential",
      inputSchema: setRecoveryCredentialSchema,
      handler: (input) =>
        run(setRecoveryCredentialSchema, input, async (parsed): Promise<OktaResource> => {
          const body: RecoveryCredentialBody = {
            credentials: {
              recovery_question: { question: parsed.question, answer: parsed.answer },
            },
          };
          return client.setRecoveryCredential(parsed.userId, body);
        }),
    },
    {
      name: "get_assigned_app_links",
      description: "List app links assigned to a user from GET /api/v1/users/{userId}/appLinks.",
      method: "GET",
      path: "/api/v1/users/{userId}/appLinks",
      operationId: "getAssignedAppLinks",
      inputSchema: userIdOnlySchema,
      handler: (input) =>
        run(userIdOnlySchema, input, async (parsed): Promise<OktaResource[]> =>
          client.getAssignedAppLinks(parsed.userId)
        ),
    },
    {
      name: "change_password",
      description: "Change a user's password via POST /credentials/change_password.",
      method: "POST",
      path: "/api/v1/users/{userId}/credentials/change_password",
      operationId: "changePassword",
      inputSchema: changePasswordSchema,
      handler: (input) =>
        run(changePasswordSchema, input, async (parsed): Promise<OktaResource> => {
          const body: ChangePasswordBody = {
            oldPassword: { value: parsed.oldPassword },
            newPassword: { value: parsed.newPassword },
          };
          return client.changePassword(parsed.userId, body);
        }),
    },
    {
      name: "change_recovery_question",
      description: "Change a user's recovery question via POST /credentials/change_recovery_question.",
      method: "POST",
      path: "/api/v1/users/{userId}/credentials/change_recovery_question",
      operationId: "changeRecoveryQuestion",
      inputSchema: changeRecoveryQuestionSchema,
      handler: (input) =>
        run(changeRecoveryQuestionSchema, input, async (parsed): Promise<OktaResource> => {
          const body: ChangeRecoveryQuestionBody = {
            password: { value: parsed.password },
            recovery_question: { question: parsed.question, answer: parsed.answer },
          };
          return client.changeRecoveryQuestion(parsed.userId, body);
        }),
    },
    {
      name: "forgot_password_one_time_code",
      description: "Start forgot-password with a one-time code via POST /credentials/forgot_password.",
      method: "POST",
      path: "/api/v1/users/{userId}/credentials/forgot_password",
      operationId: "forgotPassword(oneTimeCode)",
      inputSchema: forgotPasswordSchema,
      handler: (input) =>
        run(forgotPasswordSchema, input, async (parsed): Promise<OktaResource> =>
          client.forgotPasswordOneTimeCode(parsed.userId, { sendEmail: parsed.sendEmail })
        ),
    },
    {
      name: "get_groups_for_user",
      description: "List the groups a user belongs to from GET /api/v1/users/{userId}/groups.",
      method: "GET",
      path: "/api/v1/users/{userId}/groups",
      operationId: "getGroupsForUser",
      inputSchema: userIdOnlySchema,
      handler: (input) =>
        run(userIdOnlySchema, input, async (parsed): Promise<OktaResource[]> =>
          client.getGroupsForUser(parsed.userId)
        ),
    },
    {
      name: "activate_user",
      description: "Activate a user via POST /api/v1/users/{userId}/lifecycle/activate.",
      method: "POST",
      path: "/api/v1/users/{userId}/lifecycle/activate",
      operationId: "activateUser",
      inputSchema: activateUserSchema,
      handler: (input) =>
        run(activateUserSchema, input, async (parsed): Promise<OktaResource> =>
          client.activateUser(parsed.userId, { sendEmail: parsed.sendEmail })
        ),
    },
    {
      name: "deactivate_user",
      description: "Deactivate a user via POST /api/v1/users/{userId}/lifecycle/deactivate.",
      method: "POST",
      path: "/api/v1/users/{userId}/lifecycle/deactivate",
      operationId: "deactivateUser",
      inputSchema: userIdOnlySchema,
      handler: (input) =>
        run(userIdOnlySchema, input, async (parsed): Promise<OktaResource> =>
          client.deactivateUser(parsed.userId)
        ),
    },
    {
      name: "set_temp_password",
      description: "Expire a password and optionally return a temp one via POST /lifecycle/expire_password.",
      method: "POST",
      path: "/api/v1/users/{userId}/lifecycle/expire_password",
      operationId: "setTempPassword",
      inputSchema: setTempPasswordSchema,
      handler: (input) =>
        run(setTempPasswordSchema, input, async (parsed): Promise<OktaResource> =>
          client.setTempPassword(parsed.userId, { tempPassword: parsed.tempPassword })
        ),
    },
    {
      name: "reset_factors",
      description: "Reset all factors for a user via POST /api/v1/users/{userId}/lifecycle/reset_factors.",
      method: "POST",
      path: "/api/v1/users/{userId}/lifecycle/reset_factors",
      operationId: "resetFactors",
      inputSchema: userIdOnlySchema,
      handler: (input) =>
        run(userIdOnlySchema, input, async (parsed): Promise<OktaResource> =>
          client.resetFactors(parsed.userId)
        ),
    },
    {
      name: "reset_password",
      description: "Reset a user's password via POST /api/v1/users/{userId}/lifecycle/reset_password.",
      method: "POST",
      path: "/api/v1/users/{userId}/lifecycle/reset_password",
      operationId: "resetPassword",
      inputSchema: resetPasswordSchema,
      handler: (input) =>
        run(resetPasswordSchema, input, async (parsed): Promise<OktaResource> =>
          client.resetPassword(parsed.userId, { sendEmail: parsed.sendEmail })
        ),
    },
    {
      name: "suspend_user",
      description: "Suspend a user via POST /api/v1/users/{userId}/lifecycle/suspend.",
      method: "POST",
      path: "/api/v1/users/{userId}/lifecycle/suspend",
      operationId: "suspendUser",
      inputSchema: userIdOnlySchema,
      handler: (input) =>
        run(userIdOnlySchema, input, async (parsed): Promise<OktaResource> =>
          client.suspendUser(parsed.userId)
        ),
    },
    {
      name: "unlock_user",
      description: "Unlock a user via POST /api/v1/users/{userId}/lifecycle/unlock.",
      method: "POST",
      path: "/api/v1/users/{userId}/lifecycle/unlock",
      operationId: "unlockUser",
      inputSchema: userIdOnlySchema,
      handler: (input) =>
        run(userIdOnlySchema, input, async (parsed): Promise<OktaResource> =>
          client.unlockUser(parsed.userId)
        ),
    },
    {
      name: "unsuspend_user",
      description: "Unsuspend a user via POST /api/v1/users/{userId}/lifecycle/unsuspend.",
      method: "POST",
      path: "/api/v1/users/{userId}/lifecycle/unsuspend",
      operationId: "unsuspendUser",
      inputSchema: userIdOnlySchema,
      handler: (input) =>
        run(userIdOnlySchema, input, async (parsed): Promise<OktaResource> =>
          client.unsuspendUser(parsed.userId)
        ),
    },
    {
      name: "clear_user_sessions",
      description: "Clear all sessions for a user via DELETE /api/v1/users/{userId}/sessions.",
      method: "DELETE",
      path: "/api/v1/users/{userId}/sessions",
      operationId: "clearUserSessions",
      inputSchema: userIdOnlySchema,
      handler: (input) =>
        run(userIdOnlySchema, input, async (parsed): Promise<OktaResource> =>
          client.clearUserSessions(parsed.userId)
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
