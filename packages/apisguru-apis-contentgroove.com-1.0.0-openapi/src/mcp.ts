import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClipResponse,
  type ClipsResponse,
  type DirectUploadResponse,
  type MediaResponse,
  type MediasResponse,
  type WebhookSubscriptionResponse,
  type WebhookSubscriptionsResponse,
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

/** Semantic MCP server exposing every operation of the ContentGroove API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-contentgroove.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const idSchema = z.string().min(1).describe("Resource identifier (UUID)");

const sortSchema = z
  .enum(["created_at", "-created_at", "original_created_at", "-original_created_at", "name", "-name"])
  .optional()
  .describe("JSON:API sort expression; prefix with '-' for descending order");

const deepObjectSchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Ransack-style filter map, e.g. { \"name_eq\": \"chimp into space\" }");

const pageSchema = z
  .object({
    number: z.number().int().min(1).optional().describe("Page number (1-based)"),
    size: z.number().int().min(1).max(100).optional().describe("Page size"),
  })
  .strict()
  .optional()
  .describe("Pagination request, serialised as page[number] / page[size]");

const listInputSchema = z
  .object({ filter: deepObjectSchema, page: pageSchema, sort: sortSchema })
  .strict();

const webhookListInputSchema = z.object({ filter: deepObjectSchema, sort: sortSchema }).strict();

const clipIdInputSchema = z.object({ id: idSchema }).strict();

const createClipInputSchema = z
  .object({
    name: z.string().min(1).describe("Clip name"),
    media_id: idSchema.describe("Identifier of the media the clip is cut from"),
    start_time: z.number().min(0).describe("Clip start time in seconds"),
    end_time: z.number().min(0).describe("Clip end time in seconds"),
  })
  .strict();

const updateClipInputSchema = z
  .object({
    id: idSchema,
    name: z.string().min(1).optional().describe("New clip name"),
    start_time: z.number().min(0).optional().describe("New start time in seconds"),
    end_time: z.number().min(0).optional().describe("New end time in seconds"),
  })
  .strict();

const createMediaInputSchema = z
  .object({
    name: z.string().optional().describe("Media name"),
    description: z.string().optional().describe("Media description"),
    source_url: z.string().url().optional().describe("Remote video/audio URL to import"),
    upload_id: z.string().min(1).optional().describe("Upload id from /direct_uploads"),
  })
  .strict();

const updateMediaInputSchema = z
  .object({
    id: idSchema,
    name: z.string().optional().describe("New media name"),
    description: z.string().optional().describe("New media description"),
  })
  .strict();

const createWebhookInputSchema = z
  .object({
    url: z.string().url().describe("HTTPS endpoint that receives webhook POSTs"),
    subscribed_events: z
      .array(z.string().min(1))
      .optional()
      .describe("Event names to subscribe to, e.g. media.processing_finished"),
  })
  .strict();

const noInputSchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "no content" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_clips",
      description: "List clips with Ransack filters, pagination and sorting (GET /clips).",
      method: "GET",
      path: "/clips",
      operationId: "getClips",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, async (parsed): Promise<ClipsResponse> =>
          client.getClips({ filter: parsed.filter, page: parsed.page, sort: parsed.sort })
        ),
    },
    {
      name: "create_clip",
      description: "Create a clip from a media between two timestamps (POST /clips).",
      method: "POST",
      path: "/clips",
      operationId: "createClip",
      inputSchema: createClipInputSchema,
      handler: (input) =>
        run(createClipInputSchema, input, async (parsed): Promise<ClipResponse> =>
          client.createClip({
            name: parsed.name,
            media_id: parsed.media_id,
            start_time: parsed.start_time,
            end_time: parsed.end_time,
          })
        ),
    },
    {
      name: "get_clip",
      description: "Fetch a single clip by id (GET /clips/{id}).",
      method: "GET",
      path: "/clips/{id}",
      operationId: "getClipById",
      inputSchema: clipIdInputSchema,
      handler: (input) =>
        run(clipIdInputSchema, input, async (parsed): Promise<ClipResponse> =>
          client.getClipById(parsed.id)
        ),
    },
    {
      name: "update_clip",
      description: "Update a clip's name or time bounds (PUT /clips/{id}).",
      method: "PUT",
      path: "/clips/{id}",
      operationId: "updateClipById",
      inputSchema: updateClipInputSchema,
      handler: (input) =>
        run(updateClipInputSchema, input, async (parsed): Promise<ClipResponse> =>
          client.updateClipById(parsed.id, {
            name: parsed.name,
            start_time: parsed.start_time,
            end_time: parsed.end_time,
          })
        ),
    },
    {
      name: "delete_clip",
      description: "Delete a clip by id (DELETE /clips/{id}).",
      method: "DELETE",
      path: "/clips/{id}",
      operationId: "deleteClipById",
      inputSchema: clipIdInputSchema,
      handler: (input) =>
        run(clipIdInputSchema, input, async (parsed): Promise<string> => {
          await client.deleteClipById(parsed.id);
          return "deleted";
        }),
    },
    {
      name: "prepare_upload",
      description: "Get a presigned upload URL and upload id for direct file uploads (GET /direct_uploads).",
      method: "GET",
      path: "/direct_uploads",
      operationId: "getUploadUrl",
      inputSchema: noInputSchema,
      handler: (input) =>
        run(noInputSchema, input, async (): Promise<DirectUploadResponse> => client.getUploadUrl()),
    },
    {
      name: "list_medias",
      description: "List medias with Ransack filters, pagination and sorting (GET /medias).",
      method: "GET",
      path: "/medias",
      operationId: "getMedias",
      inputSchema: listInputSchema,
      handler: (input) =>
        run(listInputSchema, input, async (parsed): Promise<MediasResponse> =>
          client.getMedias({ filter: parsed.filter, page: parsed.page, sort: parsed.sort })
        ),
    },
    {
      name: "create_media",
      description: "Create a media from a source URL or an uploaded file (POST /medias).",
      method: "POST",
      path: "/medias",
      operationId: "createMedia",
      inputSchema: createMediaInputSchema,
      handler: (input) =>
        run(createMediaInputSchema, input, async (parsed): Promise<MediaResponse> =>
          client.createMedia({
            name: parsed.name,
            description: parsed.description,
            source_url: parsed.source_url,
            upload_id: parsed.upload_id,
          })
        ),
    },
    {
      name: "get_media",
      description: "Fetch a single media by id (GET /medias/{id}).",
      method: "GET",
      path: "/medias/{id}",
      operationId: "getMediaById",
      inputSchema: clipIdInputSchema,
      handler: (input) =>
        run(clipIdInputSchema, input, async (parsed): Promise<MediaResponse> =>
          client.getMediaById(parsed.id)
        ),
    },
    {
      name: "update_media",
      description: "Update a media's name or description (PUT /medias/{id}).",
      method: "PUT",
      path: "/medias/{id}",
      operationId: "updateMediaById",
      inputSchema: updateMediaInputSchema,
      handler: (input) =>
        run(updateMediaInputSchema, input, async (parsed): Promise<MediaResponse> =>
          client.updateMediaById(parsed.id, { name: parsed.name, description: parsed.description })
        ),
    },
    {
      name: "delete_media",
      description: "Delete a media by id (DELETE /medias/{id}).",
      method: "DELETE",
      path: "/medias/{id}",
      operationId: "deleteMediaById",
      inputSchema: clipIdInputSchema,
      handler: (input) =>
        run(clipIdInputSchema, input, async (parsed): Promise<string> => {
          await client.deleteMediaById(parsed.id);
          return "deleted";
        }),
    },
    {
      name: "list_webhook_subscriptions",
      description: "List webhook subscriptions with filters and sorting (GET /webhook_subscriptions).",
      method: "GET",
      path: "/webhook_subscriptions",
      operationId: "getWebhookSubscriptions",
      inputSchema: webhookListInputSchema,
      handler: (input) =>
        run(webhookListInputSchema, input, async (parsed): Promise<WebhookSubscriptionsResponse> =>
          client.getWebhookSubscriptions({ filter: parsed.filter, sort: parsed.sort })
        ),
    },
    {
      name: "create_webhook_subscription",
      description: "Register a webhook endpoint for ContentGroove events (POST /webhook_subscriptions).",
      method: "POST",
      path: "/webhook_subscriptions",
      operationId: "createWebhookSubscription",
      inputSchema: createWebhookInputSchema,
      handler: (input) =>
        run(createWebhookInputSchema, input, async (parsed): Promise<WebhookSubscriptionResponse> =>
          client.createWebhookSubscription({
            url: parsed.url,
            subscribed_events: parsed.subscribed_events,
          })
        ),
    },
    {
      name: "get_webhook_subscription",
      description: "Fetch a single webhook subscription by id (GET /webhook_subscriptions/{id}).",
      method: "GET",
      path: "/webhook_subscriptions/{id}",
      operationId: "getWebhookSubscriptionById",
      inputSchema: clipIdInputSchema,
      handler: (input) =>
        run(clipIdInputSchema, input, async (parsed): Promise<WebhookSubscriptionResponse> =>
          client.getWebhookSubscriptionById(parsed.id)
        ),
    },
    {
      name: "delete_webhook_subscription",
      description: "Delete a webhook subscription by id (DELETE /webhook_subscriptions/{id}).",
      method: "DELETE",
      path: "/webhook_subscriptions/{id}",
      operationId: "deleteWebhookSubscriptionById",
      inputSchema: clipIdInputSchema,
      handler: (input) =>
        run(clipIdInputSchema, input, async (parsed): Promise<string> => {
          await client.deleteWebhookSubscriptionById(parsed.id);
          return "deleted";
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
