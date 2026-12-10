import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Message } from "./client";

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

/** Semantic MCP server exposing every operation of the FCM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-fcm-v1-openapi";
const SERVER_VERSION = "0.0.1";

const messageSchema = z
  .object({
    token: z.string().min(1).optional().describe("Registration token of the target device"),
    topic: z.string().min(1).optional().describe("Topic name, without the /topics/ prefix"),
    condition: z.string().min(1).optional().describe("Boolean condition targeting topic combinations"),
    data: z.record(z.string()).optional().describe("Arbitrary UTF-8 key/value payload"),
    notification: z
      .object({
        title: z.string().optional(),
        body: z.string().optional(),
        image: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Basic cross-platform notification template"),
    android: z.record(z.unknown()).optional().describe("Android specific options"),
    apns: z.record(z.unknown()).optional().describe("Apple Push Notification service options"),
    webpush: z.record(z.unknown()).optional().describe("Webpush protocol options"),
    fcmOptions: z.record(z.unknown()).optional().describe("Platform independent FCM SDK options"),
    name: z.string().optional().describe("Output only message identifier"),
  })
  .strict();

const globalQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Partial response field selector"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented JSON responses"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
  upload_protocol: z.string().optional().describe("Upload protocol"),
};

const sendMessageSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Firebase project, e.g. projects/my-project or projects/123456789"),
    message: messageSchema.describe("Required. Message to send"),
    validateOnly: z.boolean().optional().describe("Test the request without delivering the message"),
    ...globalQueryShape,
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
      name: "fcm_projects_messages_send",
      description:
        "Send a message to a registration token, topic or condition via POST /v1/{parent}/messages:send.",
      method: "POST",
      path: "/v1/{parent}/messages:send",
      operationId: "fcm.projects.messages.send",
      inputSchema: sendMessageSchema,
      handler: (input) =>
        run(sendMessageSchema, input, async (parsed): Promise<Message> =>
          client.sendMessage({
            parent: parsed.parent,
            body: { message: parsed.message, validateOnly: parsed.validateOnly },
            "$.xgafv": parsed["$.xgafv"],
            access_token: parsed.access_token,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauth_token: parsed.oauth_token,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            uploadType: parsed.uploadType,
            upload_protocol: parsed.upload_protocol,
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
