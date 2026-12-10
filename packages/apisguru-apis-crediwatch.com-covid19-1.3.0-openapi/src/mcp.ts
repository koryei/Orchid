import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type StatusCall,
  type VerifyName,
  type VerifyPhone,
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

/** Semantic MCP server exposing every operation of Crediwatch's Covid APIs. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-crediwatch.com-covid19-1.3.0-openapi";
const SERVER_VERSION = "1.3.0";

const querySchema = z
  .object({
    query: z.string().min(1).describe("Phone number, SKU or token to poll"),
  })
  .strict();

const verifyNameSchema = z
  .object({
    query: z.string().min(1).describe("Business name to verify"),
    state: z.string().min(1).optional().describe("Optional state filter"),
    city: z.string().min(1).optional().describe("Optional city filter"),
  })
  .strict();

const lockingSchema = z
  .object({
    query: z.string().min(1).describe("Phone number or SKU to verify"),
    lockingPeriod: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Locking period in hours (server default 24)"),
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
      name: "status_call",
      description: "Poll the status of a placed verification call from GET /api/v1/status/call.",
      method: "GET",
      path: "/api/v1/status/call",
      operationId: "status_call_api_v1_status_call_get",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<StatusCall> => client.statusCall({ query: parsed.query })),
    },
    {
      name: "status_sku",
      description: "Poll the status of a SKU verification from GET /api/v1/status/sku.",
      method: "GET",
      path: "/api/v1/status/sku",
      operationId: "status_sku_api_v1_status_sku_get",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<StatusCall> => client.statusSku({ query: parsed.query })),
    },
    {
      name: "verify_name",
      description:
        "Verify a business name, optionally filtered by state and city, from GET /api/v1/verify/name.",
      method: "GET",
      path: "/api/v1/verify/name",
      operationId: "verify_name_api_v1_verify_name_get",
      inputSchema: verifyNameSchema,
      handler: (input) =>
        run(
          verifyNameSchema,
          input,
          async (parsed): Promise<VerifyName> =>
            client.verifyName({ query: parsed.query, state: parsed.state, city: parsed.city })
        ),
    },
    {
      name: "verify_phone",
      description: "Place a verification call for a phone number from GET /api/v1/verify/phone.",
      method: "GET",
      path: "/api/v1/verify/phone",
      operationId: "verify_business_api_v1_verify_phone_get",
      inputSchema: lockingSchema,
      handler: (input) =>
        run(
          lockingSchema,
          input,
          async (parsed): Promise<VerifyPhone> =>
            client.verifyPhone({ query: parsed.query, lockingPeriod: parsed.lockingPeriod })
        ),
    },
    {
      name: "verify_sku",
      description: "Verify a SKU from GET /api/v1/verify/sku.",
      method: "GET",
      path: "/api/v1/verify/sku",
      operationId: "verify_sku_api_v1_verify_sku_get",
      inputSchema: lockingSchema,
      handler: (input) =>
        run(
          lockingSchema,
          input,
          async (parsed): Promise<VerifyPhone> =>
            client.verifySku({ query: parsed.query, lockingPeriod: parsed.lockingPeriod })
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
