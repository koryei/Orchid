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

/** Semantic MCP server exposing every operation of the BlazeMeter API Explorer. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-blazemeter.com-4-swagger";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();

const pageSchema = z
  .object({
    skip: z.union([z.number().int().min(0), z.string().min(1)]).optional().describe("Offset of the first item"),
    limit: z.union([z.number().int().min(1), z.string().min(1)]).optional().describe("Maximum items to return"),
  })
  .strict();

const terminateSchema = z
  .object({
    session_ids: z.array(z.string().min(1)).optional().describe("Identifiers of the sessions to terminate"),
  })
  .strict();

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1).describe("Current account password"),
    newPassword: z.string().min(1).describe("New account password"),
  })
  .strict();

const registerLookupSchema = z
  .object({
    email: z.string().min(1).describe("Email address"),
    password: z.string().min(1).describe("Password"),
    firstName: z.string().min(1).optional().describe("First name"),
    lastName: z.string().min(1).optional().describe("Last name"),
  })
  .strict();

const registerSchema = z
  .object({
    firstName: z.string().min(1).describe("First name"),
    lastName: z.string().min(1).describe("Last name"),
    email: z.string().min(1).describe("Email address"),
    password: z.string().min(1).describe("Password"),
  })
  .strict();

type EmptyInput = z.infer<typeof emptySchema>;
type PageInput = z.infer<typeof pageSchema>;
type TerminateInput = z.infer<typeof terminateSchema>;
type PasswordInput = z.infer<typeof passwordSchema>;
type RegisterLookupInput = z.infer<typeof registerLookupSchema>;
type RegisterInput = z.infer<typeof registerSchema>;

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
      name: "active_sessions",
      description: "List the test sessions currently running for the authenticated user (GET /user/active/sessions).",
      method: "GET",
      path: "/user/active/sessions",
      operationId: "active_sessions",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (_parsed: EmptyInput) => client.active_sessions()),
    },
    {
      name: "panic_terminate",
      description: "Terminate the given running sessions for the authenticated user (POST /user/active/terminate).",
      method: "POST",
      path: "/user/active/terminate",
      operationId: "panic_terminate",
      inputSchema: terminateSchema,
      handler: (input) =>
        run(terminateSchema, input, async (parsed: TerminateInput) =>
          client.panic_terminate({ session_ids: parsed.session_ids })
        ),
    },
    {
      name: "retrieve_collections",
      description: "List organization multi-tests with optional pagination (GET /user/collections).",
      method: "GET",
      path: "/user/collections",
      operationId: "retrieveCollections",
      inputSchema: pageSchema,
      handler: (input) =>
        run(pageSchema, input, async (parsed: PageInput) =>
          client.retrieveCollections({ skip: parsed.skip, limit: parsed.limit })
        ),
    },
    {
      name: "retrieve_invites",
      description: "List the invites pending for the authenticated user (GET /user/invites).",
      method: "GET",
      path: "/user/invites",
      operationId: "retrieveInvites",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (_parsed: EmptyInput) => client.retrieveInvites()),
    },
    {
      name: "retrieve_locations",
      description: "Get the load-generation locations available to the user (GET /user/locations).",
      method: "GET",
      path: "/user/locations",
      operationId: "retrieveLocations",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (_parsed: EmptyInput) => client.retrieveLocations()),
    },
    {
      name: "retrieve_masters",
      description: "List the private masters owned by the user with optional pagination (GET /user/masters).",
      method: "GET",
      path: "/user/masters",
      operationId: "retrieveMasters",
      inputSchema: pageSchema,
      handler: (input) =>
        run(pageSchema, input, async (parsed: PageInput) =>
          client.retrieveMasters({ skip: parsed.skip, limit: parsed.limit })
        ),
    },
    {
      name: "patch_password",
      description: "Update the account password using PATCH /user/password.",
      method: "PATCH",
      path: "/user/password",
      operationId: "patch_/user/password",
      inputSchema: passwordSchema,
      handler: (input) =>
        run(passwordSchema, input, async (parsed: PasswordInput) =>
          client.patchPassword({ currentPassword: parsed.currentPassword, newPassword: parsed.newPassword })
        ),
    },
    {
      name: "post_password",
      description: "Update the account password using POST /user/password.",
      method: "POST",
      path: "/user/password",
      operationId: "post_/user/password",
      inputSchema: passwordSchema,
      handler: (input) =>
        run(passwordSchema, input, async (parsed: PasswordInput) =>
          client.postPassword({ currentPassword: parsed.currentPassword, newPassword: parsed.newPassword })
        ),
    },
    {
      name: "put_password",
      description: "Update the account password using PUT /user/password.",
      method: "PUT",
      path: "/user/password",
      operationId: "put_/user/password",
      inputSchema: passwordSchema,
      handler: (input) =>
        run(passwordSchema, input, async (parsed: PasswordInput) =>
          client.putPassword({ currentPassword: parsed.currentPassword, newPassword: parsed.newPassword })
        ),
    },
    {
      name: "retrieve_projects",
      description: "Get the projects visible to the authenticated user (GET /user/projects).",
      method: "GET",
      path: "/user/projects",
      operationId: "retrieveProjects",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (_parsed: EmptyInput) => client.retrieveProjects()),
    },
    {
      name: "register_retrieve",
      description: "Registration lookup by email and password query parameters (GET /user/register).",
      method: "GET",
      path: "/user/register",
      operationId: "register_retrieve",
      inputSchema: registerLookupSchema,
      handler: (input) =>
        run(registerLookupSchema, input, async (parsed: RegisterLookupInput) =>
          client.register_retrieve({
            email: parsed.email,
            password: parsed.password,
            firstName: parsed.firstName,
            lastName: parsed.lastName,
          })
        ),
    },
    {
      name: "register",
      description: "Create a new BlazeMeter account (POST /user/register).",
      method: "POST",
      path: "/user/register",
      operationId: "register",
      inputSchema: registerSchema,
      handler: (input) =>
        run(registerSchema, input, async (parsed: RegisterInput) =>
          client.register({
            firstName: parsed.firstName,
            lastName: parsed.lastName,
            email: parsed.email,
            password: parsed.password,
          })
        ),
    },
    {
      name: "retrieve_tests",
      description: "List the private tests owned by the user with optional pagination (GET /user/tests).",
      method: "GET",
      path: "/user/tests",
      operationId: "retrieveTests",
      inputSchema: pageSchema,
      handler: (input) =>
        run(pageSchema, input, async (parsed: PageInput) =>
          client.retrieveTests({ skip: parsed.skip, limit: parsed.limit })
        ),
    },
    {
      name: "top",
      description: "Top-level summary of the authenticated user (GET /user/top).",
      method: "GET",
      path: "/user/top",
      operationId: "top",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (_parsed: EmptyInput) => client.top()),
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
