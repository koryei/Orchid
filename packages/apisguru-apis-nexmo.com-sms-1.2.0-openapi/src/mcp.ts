import { z } from "zod";
import {
  ApiError,
  SmsClient,
  type ClientOptions,
  type NewMessage,
  type SendSmsResult,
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

/** Semantic MCP server exposing every operation of the SMS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nexmo.com-sms-1.2.0-openapi";
const SERVER_VERSION = "1.2.0";

const formatSchema = z
  .enum(["json", "xml"])
  .describe("Response format of the API: json (default) or xml");

const recipientSchema = z
  .string()
  .regex(/^\d{7,15}$/, "to must be an E.164 number of 7 to 15 digits")
  .describe("Destination number in E.164 format, for example 447700900000");

const senderSchema = z
  .string()
  .min(1)
  .max(20)
  .describe("Sender name or number; alphanumeric sender IDs are not supported everywhere");

/**
 * Strict schema of `NewMessage` plus the `{format}` path parameter.
 */
const sendSmsSchema = z
  .object({
    format: formatSchema.optional(),
    api_key: z.string().length(8).optional().describe("Your API key; defaults to the client key"),
    api_secret: z
      .string()
      .min(6)
      .max(32)
      .optional()
      .describe("Your API secret; defaults to the client secret"),
    from: senderSchema,
    to: recipientSchema,
    text: z.string().max(1000).optional().describe("Body of the message being sent"),
    type: z
      .enum(["text", "binary", "unicode"])
      .optional()
      .describe("Format of the message body"),
    sig: z
      .string()
      .min(16)
      .max(60)
      .optional()
      .describe("Signature hash, replaces api_secret when signing requests"),
    ttl: z
      .number()
      .int()
      .min(20_000)
      .max(604_800_000)
      .optional()
      .describe("Delivery attempt duration in milliseconds"),
    "status-report-req": z
      .boolean()
      .optional()
      .describe("Ask for a delivery receipt for this message"),
    callback: z
      .string()
      .max(100)
      .url()
      .optional()
      .describe("Webhook endpoint receiving the delivery receipt of this SMS"),
    "client-ref": z.string().max(100).optional().describe("Your own reference, max 100 chars"),
    "account-ref": z.string().optional().describe("Advanced billing account reference"),
    "message-class": z
      .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])
      .optional()
      .describe("Advanced Data Coding Scheme value"),
    "protocol-id": z.number().int().optional().describe("Advanced GSM protocol identifier"),
    body: z
      .string()
      .optional()
      .describe("Advanced hex encoded binary payload, requires type binary"),
    udh: z
      .string()
      .optional()
      .describe("Advanced hex encoded User Data Header, requires type binary"),
    "content-id": z.string().optional().describe("Advanced regulatory content identifier"),
    "entity-id": z.string().optional().describe("Advanced regulatory entity identifier"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

function toMessage(parsed: z.infer<typeof sendSmsSchema>): NewMessage {
  const { format: _format, ...rest } = parsed;
  return rest;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SmsClient): readonly McpTool[] {
  return [
    {
      name: "send_sms",
      description:
        "Send an outbound SMS from your Vonage account (POST /{format}). The API answers with JSON or XML; the result carries the submitted messages, their status and the estimated price.",
      method: "POST",
      path: "/{format}",
      operationId: "send-an-sms",
      inputSchema: sendSmsSchema,
      handler: (input) =>
        run(
          sendSmsSchema,
          input,
          async (parsed): Promise<SendSmsResult> =>
            client.sendSms(toMessage(parsed), parsed.format ? { format: parsed.format } : {})
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SmsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SmsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SmsClient());

export type { ClientOptions };
