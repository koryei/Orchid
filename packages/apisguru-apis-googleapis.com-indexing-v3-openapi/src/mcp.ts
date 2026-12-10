import { z } from "zod";
import {
  ApiError,
  IndexingClient,
  type PublishUrlNotificationResponse,
  type UrlNotification,
  type UrlNotificationMetadata,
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

/** Semantic MCP server exposing every operation of the Indexing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-indexing-v3-openapi";
const SERVER_VERSION = "3.0.0";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for the fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key identifying your project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks"),
  quotaUser: z
    .string()
    .min(1)
    .max(40)
    .optional()
    .describe("Opaque quota-accounting identifier (max 40 characters)"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media (media, multipart)"),
};

const notificationTypeSchema = z
  .enum(["URL_NOTIFICATION_TYPE_UNSPECIFIED", "URL_UPDATED", "URL_DELETED"])
  .describe("The URL life cycle event that Google is being notified about");

const urlNotificationSchema = z
  .object({
    notifyTime: z.string().optional().describe("Creation timestamp; ignored at request time"),
    type: notificationTypeSchema.optional(),
    url: z.string().min(1).describe("The URL this notification refers to"),
  })
  .strict();

const metadataInputSchema = z
  .object({
    url: z.string().min(1).optional().describe("URL that is being queried"),
    ...commonShape,
  })
  .strict();

const publishInputSchema = z
  .object({
    url: z.string().min(1).optional().describe("URL that has been updated or deleted"),
    type: notificationTypeSchema.optional(),
    notifyTime: z.string().optional().describe("Creation timestamp; ignored at request time"),
    body: urlNotificationSchema.optional().describe("Full UrlNotification resource to publish"),
    ...commonShape,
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
export function createMcpTools(client: IndexingClient): readonly McpTool[] {
  return [
    {
      name: "get_url_notification_metadata",
      description:
        "Get metadata about a Web Document previously seen in successful Indexing API notifications, including the latest UrlNotification received (GET /v3/urlNotifications/metadata).",
      method: "GET",
      path: "/v3/urlNotifications/metadata",
      operationId: "indexing.urlNotifications.getMetadata",
      inputSchema: metadataInputSchema,
      handler: (input) =>
        run(metadataInputSchema, input, async (parsed): Promise<UrlNotificationMetadata> =>
          client.getMetadata({ ...parsed })
        ),
    },
    {
      name: "publish_url_notification",
      description:
        "Notify Google Web Search that a URL has been updated or deleted, returning the metadata for that URL (POST /v3/urlNotifications:publish).",
      method: "POST",
      path: "/v3/urlNotifications:publish",
      operationId: "indexing.urlNotifications.publish",
      inputSchema: publishInputSchema,
      handler: (input) =>
        run(publishInputSchema, input, async (parsed): Promise<PublishUrlNotificationResponse> => {
          const body: UrlNotification = parsed.body ?? {
            url: parsed.url,
            type: parsed.type,
            notifyTime: parsed.notifyTime,
          };
          return client.publish({ ...parsed, body });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: IndexingClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new IndexingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new IndexingClient());
