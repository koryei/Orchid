import { z } from "zod";
import { ApiError, OrchidClient, type Channel, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Twilio Chat API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_chat_v3-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const serviceSidSchema = z
  .string()
  .regex(/^IS[0-9a-fA-F]{32}$/)
  .describe("The unique SID identifier of the Service (IS followed by 32 hex characters)");

const updateChannelSchema = z
  .object({
    serviceSid: serviceSidSchema,
    sid: z
      .string()
      .min(1)
      .max(34)
      .describe("A 34 character string that uniquely identifies this Channel"),
    messagingServiceSid: z
      .string()
      .regex(/^MG[0-9a-fA-F]{32}$/)
      .optional()
      .describe("Messaging Service SID (MG followed by 32 hex characters) this channel belongs to"),
    type: z
      .enum(["public", "private"])
      .optional()
      .describe("The Type for this Channel to migrate to; only migration to private is allowed"),
    webhookEnabled: z
      .enum(["true", "false"])
      .optional()
      .describe("Value of the X-Twilio-Webhook-Enabled request header"),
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
      name: "update_channel",
      description:
        "Update a specific Channel of a Twilio Chat Service (friendly attributes, messaging service and private migration) via POST /v3/Services/{ServiceSid}/Channels/{Sid}.",
      method: "POST",
      path: "/v3/Services/{ServiceSid}/Channels/{Sid}",
      operationId: "UpdateChannel",
      inputSchema: updateChannelSchema,
      handler: (input) =>
        run(updateChannelSchema, input, async (parsed): Promise<Channel> =>
          client.updateChannel({
            serviceSid: parsed.serviceSid,
            sid: parsed.sid,
            messagingServiceSid: parsed.messagingServiceSid,
            type: parsed.type,
            webhookEnabled: parsed.webhookEnabled,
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
