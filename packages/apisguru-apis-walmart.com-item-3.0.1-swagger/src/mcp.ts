import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type MarketplaceHeaders } from "./client";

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

/** Semantic MCP server exposing every operation of the Walmart Item API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-walmart.com-item-3.0.1-swagger";
const SERVER_VERSION = "3.0.1";

const feedIdParam = z.string().min(1).describe("The feed ID returned by the upload operation");

const feedStatusFields = {
  feedId: feedIdParam.optional(),
  includeDetails: z
    .enum(["true", "false"])
    .optional()
    .describe("Include per-entity status details (default false)"),
  offset: z.string().min(1).optional().describe("First entity offset, only with includeDetails=true"),
  limit: z.string().min(1).optional().describe("Max entities to return (<= 50), only with includeDetails=true"),
};

const v2FeedStatusSchema = z.object(feedStatusFields).strict();

const v2FeedItemsStatusSchema = z.object({ ...feedStatusFields, feedId: feedIdParam }).strict();

const v3FeedStatusSchema = z
  .object({
    ...feedStatusFields,
    feedType: z
      .enum(["item", "SUPPLIER_FULL_ITEM", "CONTENT_PRODUCT"])
      .optional()
      .describe("Feed type filter for Version 3 feeds"),
  })
  .strict();

const v3FeedItemsStatusSchema = z.object({ ...feedStatusFields, feedId: feedIdParam }).strict();

const v2UploadSchema = z
  .object({
    file: z.string().min(1).describe("Feed file contents to upload"),
    fileName: z.string().min(1).optional().describe("Multipart file name (default feed.xml)"),
    feedType: z.enum(["item"]).optional().describe("Feed type (Version 2 only supports item)"),
  })
  .strict();

const v3UploadSchema = z
  .object({
    file: z.string().min(1).describe("Feed file contents to upload"),
    fileName: z.string().min(1).optional().describe("Multipart file name (default feed.xml)"),
    feedType: z
      .enum(["item", "SUPPLIER_FULL_ITEM", "CONTENT_PRODUCT"])
      .optional()
      .describe("Feed type for Version 3 uploads"),
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "v2_get_feed_item_status",
      description: "Get the status of an item feed in the Version 2 API from GET /v2/feeds.",
      method: "GET",
      path: "/v2/feeds",
      operationId: "v2getFeedItemStatus",
      inputSchema: v2FeedStatusSchema,
      handler: (input) =>
        run(v2FeedStatusSchema, input, async (parsed) =>
          client.getV2FeedItemStatus({
            feedId: parsed.feedId,
            includeDetails: parsed.includeDetails,
            offset: parsed.offset,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "v2_upload_item_feed",
      description: "Upload an item feed to the Version 2 API via POST /v2/feeds and receive a feed ID.",
      method: "POST",
      path: "/v2/feeds",
      operationId: "v2doPostMultiPart",
      inputSchema: v2UploadSchema,
      handler: (input) =>
        run(v2UploadSchema, input, async (parsed) =>
          client.uploadV2ItemFeed({ file: parsed.file, fileName: parsed.fileName, feedType: parsed.feedType })
        ),
    },
    {
      name: "v2_get_all_items_status",
      description: "Get the status of all items within a Version 2 feed from GET /v2/feeds/{feedId}.",
      method: "GET",
      path: "/v2/feeds/{feedId}",
      operationId: "v2getAllItemsStatus",
      inputSchema: v2FeedItemsStatusSchema,
      handler: (input) =>
        run(v2FeedItemsStatusSchema, input, async (parsed) =>
          client.getV2FeedItemsStatus({
            feedId: parsed.feedId,
            includeDetails: parsed.includeDetails,
            offset: parsed.offset,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "v3_get_feed_item_status",
      description: "Get the status of an item feed in the Version 3 API from GET /v3/feeds.",
      method: "GET",
      path: "/v3/feeds",
      operationId: "v3getFeedItemStatus",
      inputSchema: v3FeedStatusSchema,
      handler: (input) =>
        run(v3FeedStatusSchema, input, async (parsed) =>
          client.getV3FeedItemStatus({
            feedId: parsed.feedId,
            includeDetails: parsed.includeDetails,
            offset: parsed.offset,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "v3_upload_item_feed",
      description: "Upload an item feed to the Version 3 API via POST /v3/feeds and receive a feed ID.",
      method: "POST",
      path: "/v3/feeds",
      operationId: "v3doPostMultiPart",
      inputSchema: v3UploadSchema,
      handler: (input) =>
        run(v3UploadSchema, input, async (parsed) =>
          client.uploadV3ItemFeed({ file: parsed.file, fileName: parsed.fileName, feedType: parsed.feedType })
        ),
    },
    {
      name: "v3_get_all_items_status",
      description: "Get the status of all items within a Version 3 feed from GET /v3/feeds/{feedId}.",
      method: "GET",
      path: "/v3/feeds/{feedId}",
      operationId: "v3getAllItemsStatus",
      inputSchema: v3FeedItemsStatusSchema,
      handler: (input) =>
        run(v3FeedItemsStatusSchema, input, async (parsed) =>
          client.getV3FeedItemsStatus({
            feedId: parsed.feedId,
            includeDetails: parsed.includeDetails,
            offset: parsed.offset,
            limit: parsed.limit,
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

export type { ClientOptions, MarketplaceHeaders };
