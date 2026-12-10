import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Message, type SendMessageRequest } from "./client";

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

/** Semantic MCP server exposing every operation of the Firebase Cloud Messaging API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-javatpoint.com-v1-openapi";
const SERVER_VERSION = "0.0.1";

const stringMapSchema = z.record(z.string(), z.string()).describe("Arbitrary UTF-8 key/value payload");

const colorSchema = z
  .object({
    alpha: z.number().min(0).max(1).optional(),
    red: z.number().min(0).max(1).optional(),
    green: z.number().min(0).max(1).optional(),
    blue: z.number().min(0).max(1).optional(),
  })
  .strict();

const lightSettingsSchema = z
  .object({
    color: colorSchema.optional(),
    lightOffDuration: z.string().optional(),
    lightOnDuration: z.string().optional(),
  })
  .strict();

const androidNotificationSchema = z
  .object({
    title: z.string().optional(),
    body: z.string().optional(),
    icon: z.string().optional(),
    color: z.string().optional(),
    sound: z.string().optional(),
    tag: z.string().optional(),
    clickAction: z.string().optional(),
    image: z.string().optional(),
    ticker: z.string().optional(),
    sticky: z.boolean().optional(),
    localOnly: z.boolean().optional(),
    channelId: z.string().optional(),
    eventTime: z.string().optional(),
    notificationPriority: z
      .enum([
        "PRIORITY_UNSPECIFIED",
        "PRIORITY_MIN",
        "PRIORITY_LOW",
        "PRIORITY_DEFAULT",
        "PRIORITY_HIGH",
        "PRIORITY_MAX",
      ])
      .optional(),
    visibility: z.enum(["VISIBILITY_UNSPECIFIED", "PRIVATE", "PUBLIC", "SECRET"]).optional(),
    notificationCount: z.number().int().optional(),
    lightSettings: lightSettingsSchema.optional(),
    defaultSound: z.boolean().optional(),
    defaultVibrateTimings: z.boolean().optional(),
    defaultLightSettings: z.boolean().optional(),
    vibrateTimings: z.array(z.string()).optional(),
    titleLocKey: z.string().optional(),
    titleLocArgs: z.array(z.string()).optional(),
    bodyLocKey: z.string().optional(),
    bodyLocArgs: z.array(z.string()).optional(),
    bypassProxyNotification: z.boolean().optional(),
  })
  .strict();

const androidConfigSchema = z
  .object({
    collapseKey: z.string().optional(),
    priority: z.enum(["NORMAL", "HIGH"]).optional(),
    ttl: z.string().optional(),
    restrictedPackageName: z.string().optional(),
    data: stringMapSchema.optional(),
    notification: androidNotificationSchema.optional(),
    fcmOptions: z.object({ analyticsLabel: z.string().optional() }).strict().optional(),
    directBootOk: z.boolean().optional(),
  })
  .strict();

const apnsConfigSchema = z
  .object({
    headers: stringMapSchema.optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
    fcmOptions: z
      .object({ analyticsLabel: z.string().optional(), image: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const webpushConfigSchema = z
  .object({
    headers: stringMapSchema.optional(),
    data: stringMapSchema.optional(),
    notification: z.record(z.string(), z.unknown()).optional(),
    fcmOptions: z
      .object({ link: z.string().optional(), analyticsLabel: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const messageSchema = z
  .object({
    name: z.string().optional(),
    data: stringMapSchema.optional(),
    notification: z
      .object({ title: z.string().optional(), body: z.string().optional(), image: z.string().optional() })
      .strict()
      .optional(),
    android: androidConfigSchema.optional(),
    webpush: webpushConfigSchema.optional(),
    apns: apnsConfigSchema.optional(),
    fcmOptions: z.object({ analyticsLabel: z.string().optional() }).strict().optional(),
    token: z.string().optional(),
    topic: z.string().optional(),
    condition: z.string().optional(),
  })
  .strict();

const sendMessageSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .regex(/^projects\/[^/]+$/, "parent must match projects/{project_id}")
      .describe("Firebase project id, formatted as projects/{project_id}"),
    message: messageSchema.optional().describe("Message to send"),
    validateOnly: z.boolean().optional().describe("Validate without delivering the message"),
    dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().optional().describe("JSONP callback"),
    fields: z.string().optional().describe("Selector specifying which fields to include"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
    quotaUser: z.string().max(40).optional().describe("Quota user, up to 40 characters"),
    uploadProtocol: z.string().optional().describe("Upload protocol for media"),
    uploadType: z.string().optional().describe("Legacy upload protocol for media"),
  })
  .strict();

type SendMessageInput = z.infer<typeof sendMessageSchema>;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function toRequestBody(parsed: SendMessageInput): SendMessageRequest {
  const body: SendMessageRequest = {};
  if (parsed.message !== undefined) {
    body.message = parsed.message as Message;
  }
  if (parsed.validateOnly !== undefined) {
    body.validateOnly = parsed.validateOnly;
  }
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "send_message",
      description:
        "Send a message to a specified target (registration token, topic or condition) from POST /v1/{parent}/messages:send.",
      method: "POST",
      path: "/v1/{parent}/messages:send",
      operationId: "fcm.projects.messages.send",
      inputSchema: sendMessageSchema,
      handler: (input) =>
        run(sendMessageSchema, input, async (parsed): Promise<Message> =>
          client.sendMessage({
            parent: parsed.parent,
            body: toRequestBody(parsed),
            dollarXgafv: parsed.dollarXgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            uploadProtocol: parsed.uploadProtocol,
            uploadType: parsed.uploadType,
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
