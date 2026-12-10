import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PagedListingRecommendationCollection,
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

/** Semantic MCP server exposing every operation of the eBay Recommendation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ebay.com-sell-recommendation-1.1.0-openapi";
const SERVER_VERSION = "1.1.0";

const findListingRecommendationsSchema = z
  .object({
    filter: z
      .string()
      .min(1)
      .optional()
      .describe('Response filter, currently only "recommendationTypes:{AD}" is supported'),
    limit: z
      .string()
      .regex(/^\d+$/)
      .optional()
      .describe("Maximum number of recommendations per page (default 10, maximum 500)"),
    offset: z
      .string()
      .regex(/^\d+$/)
      .optional()
      .describe("Number of recommendations to skip before the first returned one (default 0)"),
    marketplaceId: z
      .string()
      .min(1)
      .describe("eBay marketplace ID of the listed items, sent as the X-EBAY-C-MARKETPLACE-ID header"),
    listingIds: z
      .array(z.string().min(1))
      .max(500)
      .optional()
      .describe("Listing IDs to review (max 500); omit to review all active listings"),
    timeoutMs: z
      .number()
      .int()
      .positive()
      .max(120_000)
      .optional()
      .describe("Per-call request timeout in milliseconds"),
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
      name: "find_listing_recommendations",
      description:
        "Get Promoted Listings ad recommendations for a seller's eBay listings from POST /find. Returns the paginated recommendation collection with bid percentages and promoteWithAd indicators; pass listingIds to review specific listings or omit them to review all active listings.",
      method: "POST",
      path: "/find",
      operationId: "findListingRecommendations",
      inputSchema: findListingRecommendationsSchema,
      handler: (input) =>
        run(
          findListingRecommendationsSchema,
          input,
          async (parsed): Promise<PagedListingRecommendationCollection> =>
            client.findListingRecommendations(
              {
                marketplaceId: parsed.marketplaceId,
                filter: parsed.filter,
                limit: parsed.limit,
                offset: parsed.offset,
                body: parsed.listingIds === undefined ? undefined : { listingIds: parsed.listingIds },
              },
              parsed.timeoutMs === undefined ? {} : { timeoutMs: parsed.timeoutMs }
            )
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
