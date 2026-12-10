import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type WebChannel } from "./client";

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

/** Semantic MCP server exposing every operation of the Twilio Flex API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_flex_v2-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const createWebChannelSchema = z
  .object({
    AddressSid: z
      .string()
      .min(1)
      .describe(
        "The SID of the Conversations Address. When a conversation is created on the Flex backend, the callback URL is set to the corresponding Studio Flow SID or webhook URL in that address configuration."
      ),
    ChatFriendlyName: z
      .string()
      .min(1)
      .optional()
      .describe("The Conversation's friendly name."),
    CustomerFriendlyName: z
      .string()
      .min(1)
      .optional()
      .describe("The Conversation participant's friendly name."),
    PreEngagementData: z.string().optional().describe("The pre-engagement data."),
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
      name: "create_web_channel",
      description:
        "Create a Flex web channel (Conversation + participant) from POST /v2/WebChats, returning the conversation SID and participant identity.",
      method: "POST",
      path: "/v2/WebChats",
      operationId: "CreateWebChannel",
      inputSchema: createWebChannelSchema,
      handler: (input) =>
        run(
          createWebChannelSchema,
          input,
          async (parsed): Promise<WebChannel> =>
            client.createWebChannel({
              AddressSid: parsed.AddressSid,
              ChatFriendlyName: parsed.ChatFriendlyName,
              CustomerFriendlyName: parsed.CustomerFriendlyName,
              PreEngagementData: parsed.PreEngagementData,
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
