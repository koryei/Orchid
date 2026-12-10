import { z } from "zod";
import { ApiError, OrchidClient, type BulkSMSRequest, type SendSMSRequest } from "./client";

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

/** Semantic MCP server exposing every operation of the D7 SMS Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-d7networks.com-1.0.2-openapi";
const SERVER_VERSION = "1.0.2";

const contentTypeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Content-Type request header, defaults to application/json");

const acceptSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Accept request header, defaults to application/json");

const balanceInputSchema = z.object({}).strict();

const sendSmsInputSchema = z
  .object({
    to: z.number().int().describe("Destination mobile number"),
    from: z.string().min(1).describe("Sender ID / number"),
    content: z.string().min(1).describe("Message content"),
    contentType: contentTypeSchema,
    accept: acceptSchema,
  })
  .strict();

const messageSchema = z
  .object({
    to: z.array(z.string().min(1)).min(1).describe("Destination numbers"),
    content: z.string().min(1).describe("Message content"),
    from: z.string().min(1).describe("Sender ID / number"),
  })
  .strict();

const sendBatchInputSchema = z
  .object({
    messages: z.array(messageSchema).min(1).describe("Batch message bodies"),
    contentType: contentTypeSchema,
    accept: acceptSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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
      name: "balance_get",
      description: "Check the D7 SMS account balance (GET /balance).",
      method: "GET",
      path: "/balance",
      operationId: "BalanceGet",
      inputSchema: balanceInputSchema,
      handler: (input) => run(balanceInputSchema, input, async () => client.getBalance()),
    },
    {
      name: "send_post",
      description:
        "Send an SMS to one recipient through the D7 SMS Gateway (POST /send). Requires `to`, `from` and `content`.",
      method: "POST",
      path: "/send",
      operationId: "SendPost",
      inputSchema: sendSmsInputSchema,
      handler: (input) =>
        run(sendSmsInputSchema, input, async (parsed) => {
          const body: SendSMSRequest = { to: parsed.to, from: parsed.from, content: parsed.content };
          return client.sendSms(body, { contentType: parsed.contentType, accept: parsed.accept });
        }),
    },
    {
      name: "sendbatch_post",
      description:
        "Send the same message to many recipients in one call through the D7 SMS Gateway (POST /sendbatch).",
      method: "POST",
      path: "/sendbatch",
      operationId: "SendbatchPost",
      inputSchema: sendBatchInputSchema,
      handler: (input) =>
        run(sendBatchInputSchema, input, async (parsed) => {
          const body: BulkSMSRequest = {
            messages: parsed.messages.map((message) => ({
              to: message.to,
              content: message.content,
              from: message.from,
            })),
          };
          return client.sendBatch(body, { contentType: parsed.contentType, accept: parsed.accept });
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

export type { BulkSMSRequest, Message, SendSMSRequest } from "./client";
