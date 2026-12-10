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

/** Semantic MCP server exposing every operation of the Face Identity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-faceidentity-beta.azurewebsites.net-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const customerSchema = z
  .object({
    companyName: z.string().min(1).describe("The company name of customer"),
    faceRecognitionType: z.string().min(1).describe("The facial recognition type of customer, e.g. AWS or AZURE"),
    password: z.string().min(1).describe("The password of customer"),
    username: z.string().min(1).describe("The username of customer (an email address)"),
    city: z.string().optional().describe("The city of address"),
    companyDescription: z.string().optional().describe("The company description"),
    country: z.string().optional().describe("The country of address"),
    firstName: z.string().optional().describe("The first name of customer"),
    lastName: z.string().optional().describe("The last name of customer"),
    phone: z.string().optional().describe("The mobile number"),
    state: z.string().optional().describe("The state of customer"),
    streetAddress: z.string().optional().describe("The street of address"),
    zip: z.string().optional().describe("The zip code of address"),
  })
  .strict();

const loginUserSchema = z
  .object({
    username: z.string().min(1).describe("The name of user"),
    password: z.string().min(1).describe("The user password"),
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
      name: "register_customer",
      description:
        "Register a new customer with company, facial recognition and credential details via POST /authentication/customer/registration.",
      method: "POST",
      path: "/authentication/customer/registration",
      operationId: "register",
      inputSchema: customerSchema,
      handler: (input) =>
        run(customerSchema, input, async (parsed) => client.register(parsed)),
    },
    {
      name: "authenticate_user",
      description:
        "Exchange a username and password for a JWT access token via POST /authentication/customer/token.",
      method: "POST",
      path: "/authentication/customer/token",
      operationId: "authenticateUser",
      inputSchema: loginUserSchema,
      handler: (input) =>
        run(loginUserSchema, input, async (parsed) => client.authenticateUser(parsed)),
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
