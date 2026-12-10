import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FeedResult,
  type ItemGroupResponse,
  type ItemPriorityResponse,
  type ItemResponse,
  type ItemSnapshotResponse,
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

/** Semantic MCP server exposing every operation of the eBay Buy Feed API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-buy-feed-v1_beta.34.0-openapi";
const SERVER_VERSION = "v1_beta.34.0";

const feedScopeSchema = z
  .enum(["NEWLY_LISTED", "ALL_ACTIVE"])
  .describe("NEWLY_LISTED for the daily feed file, ALL_ACTIVE for the weekly bootstrap file");

const marketplaceSchema = z
  .string()
  .min(1)
  .describe("eBay marketplace ID, for example EBAY_US (case sensitive)");

const rangeSchema = z
  .string()
  .regex(/^bytes=\d+-\d+$/, "Range must look like bytes=start-end")
  .describe("Byte range of the gzip feed chunk, for example bytes=0-10485760");

const categorySchema = z.string().min(1).describe("eBay top-level (L1) category ID, for example 15032");

const dateSchema = z
  .string()
  .regex(/^\d{8}$/, "Date must use the yyyyMMdd format")
  .describe("Feed date in yyyyMMdd format, 3 to 14 days in the past");

const acceptSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Accept header override, defaults to application/json,text/tab-separated-values");

const itemFeedSchema = z
  .object({
    marketplaceId: marketplaceSchema,
    range: rangeSchema,
    feedScope: feedScopeSchema,
    categoryId: categorySchema,
    date: dateSchema.optional().describe("Required when feedScope is NEWLY_LISTED"),
    accept: acceptSchema,
  })
  .strict();

const itemGroupFeedSchema = z
  .object({
    marketplaceId: marketplaceSchema,
    feedScope: feedScopeSchema,
    categoryId: categorySchema,
    range: rangeSchema.optional(),
    date: dateSchema.optional(),
    accept: acceptSchema,
  })
  .strict();

const itemPriorityFeedSchema = z
  .object({
    marketplaceId: marketplaceSchema,
    range: rangeSchema,
    categoryId: categorySchema,
    date: dateSchema,
    accept: acceptSchema,
  })
  .strict();

const itemSnapshotFeedSchema = z
  .object({
    marketplaceId: marketplaceSchema,
    range: rangeSchema,
    categoryId: categorySchema,
    snapshotDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:00:00\.000Z$/, "Snapshot date must be UTC yyyy-MM-ddThh:00:00.000Z")
      .describe("UTC hour of the snapshot file, for example 2017-09-16T02:00:00.000Z"),
    accept: acceptSchema,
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

function summarize<T>(result: FeedResult<T>): Record<string, unknown> {
  return {
    status: result.status,
    contentRange: result.contentRange,
    lastModified: result.lastModified,
    contentType: result.contentType,
    body: result.body,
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
      name: "get_item_feed",
      description:
        "Download a TSV_GZIP Item feed chunk containing every item of a category subtree for GET /item.",
      method: "GET",
      path: "/item",
      operationId: "getItemFeed",
      inputSchema: itemFeedSchema,
      handler: (input) =>
        run(itemFeedSchema, input, async (parsed): Promise<Record<string, unknown>> =>
          summarize<ItemResponse>(await client.getItemFeed(parsed))
        ),
    },
    {
      name: "get_item_group_feed",
      description:
        "Download a TSV_GZIP Item Group feed chunk with variation data for grouped items for GET /item_group.",
      method: "GET",
      path: "/item_group",
      operationId: "getItemGroupFeed",
      inputSchema: itemGroupFeedSchema,
      handler: (input) =>
        run(itemGroupFeedSchema, input, async (parsed): Promise<Record<string, unknown>> =>
          summarize<ItemGroupResponse>(await client.getItemGroupFeed(parsed))
        ),
    },
    {
      name: "get_item_priority_feed",
      description:
        "Download a TSV_GZIP Item Priority delta feed chunk tracking campaign status changes for GET /item_priority.",
      method: "GET",
      path: "/item_priority",
      operationId: "getItemPriorityFeed",
      inputSchema: itemPriorityFeedSchema,
      handler: (input) =>
        run(itemPriorityFeedSchema, input, async (parsed): Promise<Record<string, unknown>> =>
          summarize<ItemPriorityResponse>(await client.getItemPriorityFeed(parsed))
        ),
    },
    {
      name: "get_item_snapshot_feed",
      description:
        "Download the TSV_GZIP Hourly Snapshot feed chunk of items changed within one hour for GET /item_snapshot.",
      method: "GET",
      path: "/item_snapshot",
      operationId: "getItemSnapshotFeed",
      inputSchema: itemSnapshotFeedSchema,
      handler: (input) =>
        run(itemSnapshotFeedSchema, input, async (parsed): Promise<Record<string, unknown>> =>
          summarize<ItemSnapshotResponse>(await client.getItemSnapshotFeed(parsed))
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
