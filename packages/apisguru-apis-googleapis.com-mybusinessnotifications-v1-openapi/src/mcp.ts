import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NotificationSetting,
  type NotificationType,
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

/** Semantic MCP server exposing every operation of the Notifications API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-mybusinessnotifications-v1-openapi";
const SERVER_VERSION = "0.0.1";

const NOTIFICATION_TYPES: readonly [NotificationType, ...NotificationType[]] = [
  "NOTIFICATION_TYPE_UNSPECIFIED",
  "GOOGLE_UPDATE",
  "NEW_REVIEW",
  "UPDATED_REVIEW",
  "NEW_CUSTOMER_MEDIA",
  "NEW_QUESTION",
  "UPDATED_QUESTION",
  "NEW_ANSWER",
  "UPDATED_ANSWER",
  "DUPLICATE_LOCATION",
  "LOSS_OF_VOICE_OF_MERCHANT",
  "VOICE_OF_MERCHANT_UPDATED",
];

const nameSchema = z
  .string()
  .regex(
    /^accounts\/[^/]+\/notificationSetting$/,
    "name must look like accounts/{account_id}/notificationSetting"
  )
  .describe("Resource name, e.g. accounts/123/notificationSetting");

const googleQuerySchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
    quotaUser: z.string().max(40).optional().describe("Quota bucket, at most 40 characters"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  })
  .strict();

const notificationSettingSchema = z
  .object({
    name: nameSchema.optional(),
    notificationTypes: z
      .array(z.enum(NOTIFICATION_TYPES))
      .optional()
      .describe("Types of notifications sent to the Pub/Sub topic"),
    pubsubTopic: z
      .string()
      .optional()
      .describe("Pub/Sub topic receiving the notifications; empty string unsubscribes"),
  })
  .strict();

const getNotificationSettingSchema = z
  .object({
    name: nameSchema,
    query: googleQuerySchema.optional().describe("Google-standard query parameters"),
  })
  .strict();

const updateNotificationSettingSchema = z
  .object({
    name: nameSchema,
    updateMask: z
      .string()
      .min(1)
      .optional()
      .describe("Fields to update; the only editable field is notification_setting"),
    body: notificationSettingSchema.optional().describe("NotificationSetting payload"),
    query: googleQuerySchema.optional().describe("Google-standard query parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  let message: string;
  let status = 0;
  if (error instanceof ApiError) {
    message = error.message;
    status = error.status;
  } else if (error instanceof z.ZodError) {
    message = error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
  } else if (error instanceof Error) {
    message = error.message;
  } else {
    message = "Unknown error";
  }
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
      name: "get_notification_setting",
      description:
        "Returns the Pub/Sub notification settings for a business account (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "mybusinessnotifications.accounts.getNotificationSetting",
      inputSchema: getNotificationSettingSchema,
      handler: (input) =>
        run(getNotificationSettingSchema, input, async (parsed): Promise<NotificationSetting> =>
          client.getNotificationSetting({ name: parsed.name, query: parsed.query })
        ),
    },
    {
      name: "update_notification_setting",
      description:
        "Sets the Pub/Sub topic and notification types for a business account (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "mybusinessnotifications.accounts.updateNotificationSetting",
      inputSchema: updateNotificationSettingSchema,
      handler: (input) =>
        run(updateNotificationSettingSchema, input, async (parsed): Promise<NotificationSetting> =>
          client.updateNotificationSetting({
            name: parsed.name,
            updateMask: parsed.updateMask,
            body: parsed.body,
            query: parsed.query,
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
