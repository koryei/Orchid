import { z } from "zod";
import {
  AltoroClient,
  ApiError,
  type AccountDetail,
  type AccountSummary,
  type FeedbackRecord,
  type LoginResult,
  type OperationResult,
  type Transaction,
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

/** Semantic MCP server exposing every operation of the AltoroJ REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-testfire.net-altoroj-1.0.2-swagger";
const SERVER_VERSION = "1.0.2";

const authorizationSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Authorization token value, e.g. 'Bearer <token>'; defaults to the server token");

const accountNoSchema = z.string().min(1).max(64).describe("Account id, e.g. 800000");

const authInput = { authorization: authorizationSchema };

const accountListSchema = z.object({ ...authInput }).strict();

const accountDetailSchema = z.object({ accountNo: accountNoSchema, ...authInput }).strict();

const transactionSearchSchema = z
  .object({
    accountNo: accountNoSchema,
    startDate: z.string().min(4).describe("Inclusive start date, YYYY-MM-DD"),
    endDate: z.string().min(4).describe("Inclusive end date, YYYY-MM-DD"),
    ...authInput,
  })
  .strict();

const addUserSchema = z
  .object({
    firstname: z.string().min(1).describe("First name of the new user"),
    lastname: z.string().min(1).describe("Last name of the new user"),
    username: z.string().min(1).describe("Desired unique username"),
    password1: z.string().min(1).describe("Desired password"),
    password2: z.string().min(1).describe("Repeated password, must match password1"),
    ...authInput,
  })
  .strict();

const changePasswordSchema = z
  .object({
    username: z.string().min(1).describe("Username whose password changes"),
    password1: z.string().min(1).describe("New password"),
    password2: z.string().min(1).describe("Repeated new password"),
    ...authInput,
  })
  .strict();

const feedbackSubmitSchema = z
  .object({
    name: z.string().min(1).describe("Sender full name"),
    email: z.string().min(3).describe("Sender email address"),
    subject: z.string().min(1).describe("Short subject line"),
    message: z.string().min(1).describe("Complete feedback message"),
  })
  .strict();

const feedbackGetSchema = z
  .object({ feedbackId: z.string().min(1).max(64).describe("Feedback identifier"), ...authInput })
  .strict();

const loginStatusSchema = z.object({ ...authInput }).strict();

const loginSchema = z
  .object({
    username: z.string().min(1).describe("Account username"),
    password: z.string().min(1).describe("Account password"),
  })
  .strict();

const logoutSchema = z.object({}).strict();

const transferSchema = z
  .object({
    fromAccount: z.string().min(1).describe("Account the money leaves"),
    toAccount: z.string().min(1).describe("Account the money arrives in"),
    transferAmount: z.string().min(1).describe("Amount as a decimal string, e.g. 200"),
    ...authInput,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AltoroClient): readonly McpTool[] {
  return [
    {
      name: "list_accounts",
      description:
        "List every bank account owned by the authenticated user (GET /account). Requires an Authorization token.",
      method: "GET",
      path: "/account",
      operationId: "getAccount",
      inputSchema: accountListSchema,
      handler: (input) =>
        run(accountListSchema, input, async (parsed): Promise<AccountSummary[]> =>
          client.listAccounts({ authorization: parsed.authorization })
        ),
    },
    {
      name: "get_account_balance",
      description:
        "Return details and balance for one account id (GET /account/{accountNo}). Requires an Authorization token.",
      method: "GET",
      path: "/account/{accountNo}",
      operationId: "getAccountBalance",
      inputSchema: accountDetailSchema,
      handler: (input) =>
        run(accountDetailSchema, input, async (parsed): Promise<AccountDetail> =>
          client.getAccountBalance(parsed.accountNo, { authorization: parsed.authorization })
        ),
    },
    {
      name: "show_last_ten_transactions",
      description:
        "Return the last ten transactions attached to an account (GET /account/{accountNo}/transactions). Requires an Authorization token.",
      method: "GET",
      path: "/account/{accountNo}/transactions",
      operationId: "showLastTenTransactions",
      inputSchema: accountDetailSchema,
      handler: (input) =>
        run(accountDetailSchema, input, async (parsed): Promise<Transaction[]> =>
          client.showLastTenTransactions(parsed.accountNo, { authorization: parsed.authorization })
        ),
    },
    {
      name: "get_transactions",
      description:
        "Return transactions of one account between two dates (POST /account/{accountNo}/transactions). Requires an Authorization token.",
      method: "POST",
      path: "/account/{accountNo}/transactions",
      operationId: "getTransactions",
      inputSchema: transactionSearchSchema,
      handler: (input) =>
        run(transactionSearchSchema, input, async (parsed): Promise<Transaction[]> =>
          client.getTransactions(
            parsed.accountNo,
            { startDate: parsed.startDate, endDate: parsed.endDate },
            { authorization: parsed.authorization }
          )
        ),
    },
    {
      name: "add_user",
      description: "Create a new bank user (POST /admin/addUser). Requires an administrator Authorization token.",
      method: "POST",
      path: "/admin/addUser",
      operationId: "addUser",
      inputSchema: addUserSchema,
      handler: (input) =>
        run(addUserSchema, input, async (parsed): Promise<OperationResult> =>
          client.addUser(
            {
              firstname: parsed.firstname,
              lastname: parsed.lastname,
              username: parsed.username,
              password1: parsed.password1,
              password2: parsed.password2,
            },
            { authorization: parsed.authorization }
          )
        ),
    },
    {
      name: "change_password",
      description:
        "Change the password of a bank user (POST /admin/changePassword). Requires an administrator Authorization token.",
      method: "POST",
      path: "/admin/changePassword",
      operationId: "changePassword",
      inputSchema: changePasswordSchema,
      handler: (input) =>
        run(changePasswordSchema, input, async (parsed): Promise<OperationResult> =>
          client.changePassword(
            { username: parsed.username, password1: parsed.password1, password2: parsed.password2 },
            { authorization: parsed.authorization }
          )
        ),
    },
    {
      name: "send_feedback",
      description: "Submit feedback for the bank (POST /feedback/submit). No authentication required.",
      method: "POST",
      path: "/feedback/submit",
      operationId: "sendFeedback",
      inputSchema: feedbackSubmitSchema,
      handler: (input) =>
        run(feedbackSubmitSchema, input, async (parsed): Promise<OperationResult> =>
          client.sendFeedback({
            name: parsed.name,
            email: parsed.email,
            subject: parsed.subject,
            message: parsed.message,
          })
        ),
    },
    {
      name: "get_feedback",
      description:
        "Retrieve one feedback record by id (GET /feedback/{feedbackId}). Requires an Authorization token.",
      method: "GET",
      path: "/feedback/{feedbackId}",
      operationId: "getFeedback",
      inputSchema: feedbackGetSchema,
      handler: (input) =>
        run(feedbackGetSchema, input, async (parsed): Promise<FeedbackRecord> =>
          client.getFeedback(parsed.feedbackId, { authorization: parsed.authorization })
        ),
    },
    {
      name: "check_login",
      description:
        "Return the logged-in username when a session is active (GET /login). Requires an Authorization token.",
      method: "GET",
      path: "/login",
      operationId: "checkLogin",
      inputSchema: loginStatusSchema,
      handler: (input) =>
        run(loginStatusSchema, input, async (parsed): Promise<LoginResult> =>
          client.checkLogin({ authorization: parsed.authorization })
        ),
    },
    {
      name: "login",
      description:
        "Exchange a username and password for a Bearer token (POST /login). Send the token as 'Bearer <token>' afterwards.",
      method: "POST",
      path: "/login",
      operationId: "login",
      inputSchema: loginSchema,
      handler: (input) =>
        run(loginSchema, input, async (parsed): Promise<LoginResult> =>
          client.login({ username: parsed.username, password: parsed.password })
        ),
    },
    {
      name: "logout",
      description: "End the current session (GET /logout).",
      method: "GET",
      path: "/logout",
      operationId: "doLogOut",
      inputSchema: logoutSchema,
      handler: (input) => run(logoutSchema, input, async (): Promise<OperationResult> => client.logout()),
    },
    {
      name: "transfer",
      description:
        "Transfer money between two accounts (POST /transfer). Requires an Authorization token.",
      method: "POST",
      path: "/transfer",
      operationId: "trasnfer",
      inputSchema: transferSchema,
      handler: (input) =>
        run(transferSchema, input, async (parsed): Promise<OperationResult> =>
          client.transfer(
            {
              fromAccount: parsed.fromAccount,
              toAccount: parsed.toAccount,
              transferAmount: parsed.transferAmount,
            },
            { authorization: parsed.authorization }
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AltoroClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AltoroClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AltoroClient());
