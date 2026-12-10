import { z } from "zod";
import { ApiError, OrchidClient, type AbuResponse, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Mastercard ABU API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-maws-1.1.0-swagger";
const SERVER_VERSION = "1.1.0";

const paramsSchema = z
  .object({
    merchantId: z
      .string()
      .min(15)
      .max(15)
      .describe("Registered merchant ID mapped to the customer ID (exactly 15 characters)"),
    oldAccountNumber: z
      .string()
      .min(16)
      .max(19)
      .describe("Account number on file provided by the merchant (16-19 characters)"),
    oldExpirationDate: z
      .string()
      .regex(/^\d{4}$/)
      .describe("Expiration date on file in MMYY format, e.g. 0714"),
    ica: z
      .string()
      .min(0)
      .max(11)
      .optional()
      .describe("ICA number, required when several ICAs share the same client key"),
    discretionaryData: z
      .string()
      .max(10)
      .optional()
      .describe("Optional data echoed back to match the original inquiry"),
    subMerchantId: z
      .string()
      .min(15)
      .max(15)
      .optional()
      .describe("Sub-merchant ID when the merchant ID is a facilitator or aggregator"),
    subscribe: z
      .enum(["subscribe", "un-subscribe", "query"])
      .optional()
      .describe("Push-model subscription action for PAN updates"),
  })
  .strict();

const abuSchema = z
  .object({
    id: z.string().min(1).describe("Client-established JSON-RPC request identifier"),
    jsonrpc: z.literal("2.0").optional().describe('JSON-RPC protocol version, exactly "2.0"'),
    method: z.literal("abu").describe('JSON-RPC method name, exactly "abu"'),
    params: paramsSchema,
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
      name: "abu_post",
      description:
        "Access Mastercard ABU (Automatic Billing Updater) pull/push methods for a merchant PAN, " +
        "returning the most up-to-date account and expiration data via POST /v1/maws.",
      method: "POST",
      path: "/v1/maws",
      operationId: "abuPost",
      inputSchema: abuSchema,
      handler: (input) =>
        run(abuSchema, input, async (parsed): Promise<AbuResponse> =>
          client.abuPost({
            id: parsed.id,
            jsonrpc: parsed.jsonrpc,
            method: parsed.method,
            params: parsed.params,
          })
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
