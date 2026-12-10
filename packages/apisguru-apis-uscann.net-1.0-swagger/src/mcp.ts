import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ForgotMailToken,
  type JwtResponse,
  type MailToken,
  type ResponseStatus,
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

/** Semantic MCP server exposing every operation of the USCANN Authentication API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-uscann.net-1.0-swagger";
const SERVER_VERSION = "1.0";

const emailModelSchema = z
  .object({
    email: z.string().min(1).describe("The email of the user that receives the reset link"),
  })
  .strict();

const mailTokenSchema = z
  .object({
    activity: z.string().min(1).describe("The user activity the token was issued for"),
    token: z.string().min(1).describe("The mail token value"),
  })
  .strict();

const forgotMailTokenSchema = z
  .object({
    activity: z.string().min(1).describe("The user activity the token was issued for"),
    token: z.string().min(1).describe("The mail token value"),
    password: z.string().min(1).optional().describe("The new password to store for the user"),
  })
  .strict();

const loginUserSchema = z
  .object({
    username: z.string().min(1).describe("The username of the user"),
    password: z.string().min(1).describe("The password of the user"),
  })
  .strict();

const registrationModelSchema = z
  .object({
    companyName: z.string().min(1).describe("The company name of the customer"),
    email: z.string().min(1).describe("The email of the customer"),
    password: z.string().min(1).describe("The password of the customer"),
    username: z.string().min(1).describe("The username of the customer"),
    city: z.string().optional().describe("The city of the address"),
    companyDescription: z.string().optional().describe("The company description"),
    country: z.string().optional().describe("The country of the address"),
    date1: z.string().optional().describe("The buffer date 1"),
    date2: z.string().optional().describe("The buffer date 2"),
    date3: z.string().optional().describe("The buffer date 3"),
    firstName: z.string().optional().describe("The first name of the customer"),
    lastName: z.string().optional().describe("The last name of the customer"),
    number1: z.number().int().optional().describe("The buffer number 1"),
    number2: z.number().int().optional().describe("The buffer number 2"),
    number3: z.number().int().optional().describe("The buffer number 3"),
    phone: z.string().optional().describe("The mobile number"),
    state: z.string().optional().describe("The state of the customer"),
    storage: z.string().optional().describe("The facial recognition type of the customer"),
    streetAddress: z.string().optional().describe("The street of the address"),
    string1: z.string().optional().describe("The buffer string 1"),
    string2: z.string().optional().describe("The buffer string 2"),
    string3: z.string().optional().describe("The buffer string 3"),
    zip: z.string().optional().describe("The zip code of the address"),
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
      name: "forgot_password",
      description:
        "Send a password reset email to a user via POST /authentication/forgotPassword and return the operation status.",
      method: "POST",
      path: "/authentication/forgotPassword",
      operationId: "forgotPassword",
      inputSchema: emailModelSchema,
      handler: (input) =>
        run(emailModelSchema, input, async (parsed): Promise<ResponseStatus> =>
          client.forgotPassword({ email: parsed.email })
        ),
    },
    {
      name: "register_customer",
      description:
        "Register a new customer account via POST /authentication/register with the full registration form.",
      method: "POST",
      path: "/authentication/register",
      operationId: "register",
      inputSchema: registrationModelSchema,
      handler: (input) =>
        run(registrationModelSchema, input, async (parsed): Promise<ResponseStatus> =>
          client.register(parsed)
        ),
    },
    {
      name: "set_forgot_password",
      description:
        "Validate a mail token and store the new password via POST /authentication/setForgotPassword.",
      method: "POST",
      path: "/authentication/setForgotPassword",
      operationId: "setForgotPassword",
      inputSchema: forgotMailTokenSchema,
      handler: (input) =>
        run(forgotMailTokenSchema, input, async (parsed): Promise<ResponseStatus> => {
          const body: ForgotMailToken = {
            activity: parsed.activity,
            token: parsed.token,
            ...(parsed.password === undefined ? {} : { password: parsed.password }),
          };
          return client.setForgotPassword(body);
        }),
    },
    {
      name: "authenticate_user",
      description:
        "Authenticate a user with username and password via POST /authentication/token and return the JWT response.",
      method: "POST",
      path: "/authentication/token",
      operationId: "authenticateUser",
      inputSchema: loginUserSchema,
      handler: (input) =>
        run(loginUserSchema, input, async (parsed): Promise<JwtResponse> =>
          client.authenticateUser({ username: parsed.username, password: parsed.password })
        ),
    },
    {
      name: "validate_mail_token",
      description: "Validate a mail token for a user activity via POST /authentication/validateMailToken.",
      method: "POST",
      path: "/authentication/validateMailToken",
      operationId: "validateMailToken",
      inputSchema: mailTokenSchema,
      handler: (input) =>
        run(mailTokenSchema, input, async (parsed): Promise<ResponseStatus> => {
          const body: MailToken = { activity: parsed.activity, token: parsed.token };
          return client.validateMailToken(body);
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
