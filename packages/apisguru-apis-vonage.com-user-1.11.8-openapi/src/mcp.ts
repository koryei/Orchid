import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Vonage User API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vonage.com-user-1.11.8-openapi";
const SERVER_VERSION = "1.11.8";

const getUsersSchema = z
  .object({
    accountId: z.union([z.string().min(1), z.number()]).describe("The Vonage Business Cloud account ID"),
    pageSize: z.number().int().positive().optional().describe("Number of records per page"),
    page: z.number().int().positive().optional().describe("Current page number"),
    firstName: z.string().min(1).optional().describe("Filter by first name"),
    lastName: z.string().min(1).optional().describe("Filter by last name"),
    loginName: z.string().min(1).optional().describe("Filter by login name"),
    email: z.string().min(1).optional().describe("Filter by email address"),
  })
  .strict();

const getUserByIdSchema = z
  .object({
    accountId: z.union([z.string().min(1), z.number()]).describe("The Vonage Business Cloud account ID"),
    userId: z.union([z.number(), z.string().min(1)]).describe("The Vonage Business Cloud user ID"),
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
      name: "get_account_users",
      description:
        "Get account users data by account ID, with optional pagination and name/login/email filters, from GET /api/accounts/{account_id}/users.",
      method: "GET",
      path: "/api/accounts/{account_id}/users",
      operationId: "UserCtrl.getUsers",
      inputSchema: getUsersSchema,
      handler: (input) =>
        run(getUsersSchema, input, async (parsed) =>
          client.getUsers(parsed.accountId, {
            pageSize: parsed.pageSize,
            page: parsed.page,
            firstName: parsed.firstName,
            lastName: parsed.lastName,
            loginName: parsed.loginName,
            email: parsed.email,
          })
        ),
    },
    {
      name: "get_user_by_id",
      description:
        "Get user data by account ID and user ID from GET /api/accounts/{account_id}/users/{user_id}.",
      method: "GET",
      path: "/api/accounts/{account_id}/users/{user_id}",
      operationId: "UserCtrl.getUserByID",
      inputSchema: getUserByIdSchema,
      handler: (input) =>
        run(getUserByIdSchema, input, async (parsed) => client.getUserById(parsed.accountId, parsed.userId)),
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
