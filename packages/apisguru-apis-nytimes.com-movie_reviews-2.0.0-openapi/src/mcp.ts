import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Critic,
  type CriticsResponse,
  type Movie,
  type MoviesResponse,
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

/** Semantic MCP server exposing every operation of the NYT Movie Reviews API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nytimes.com-movie_reviews-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

const dateRangeSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(;\d{4}-\d{2}-\d{2})?$/)
  .describe("Single date YYYY-MM-DD or range YYYY-MM-DD;YYYY-MM-DD");

const orderSchema = z
  .enum(["by-title", "by-publication-date", "by-opening-date"])
  .describe("Sort order; date orders are reverse chronological, by-title is alphabetical");

const offsetSchema = z
  .number()
  .int()
  .min(0)
  .multipleOf(20)
  .describe("Positive integer offset, multiple of 20");

const criticsSchema = z
  .object({
    resourceType: z
      .string()
      .min(1)
      .describe("all | full-time | part-time | [reviewer-name]"),
  })
  .strict();

const searchSchema = z
  .object({
    query: z.string().min(1).optional().describe("Search keywords matching movie title and indexed terms"),
    criticsPick: z.enum(["Y", "N"]).optional().describe("Y for NYT Critics' Picks only, N to exclude them"),
    reviewer: z.string().min(1).optional().describe("Reviewer name, formatted like Manohla Dargis"),
    publicationDate: dateRangeSchema.optional(),
    openingDate: dateRangeSchema.optional(),
    offset: offsetSchema.optional(),
    order: orderSchema.optional(),
  })
  .strict();

const reviewsSchema = z
  .object({
    resourceType: z.enum(["all", "picks"]).describe("all for every review, picks for Critics' Picks"),
    offset: offsetSchema.optional(),
    order: orderSchema.optional(),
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
      name: "get_critics",
      description:
        "List New York Times film critics from GET /critics/{resource-type}.json. Pass all, full-time, part-time, or a reviewer name.",
      method: "GET",
      path: "/critics/{resource-type}.json",
      operationId: "get_critics_by_resource_type",
      inputSchema: criticsSchema,
      handler: (input) =>
        run(criticsSchema, input, async (parsed): Promise<CriticsResponse> =>
          client.getCritics({ resourceType: parsed.resourceType })
        ),
    },
    {
      name: "search_reviews",
      description:
        "Search New York Times movie reviews by keyword, critic, publication/opening date, Critics' Pick flag, offset and sort order from GET /reviews/search.json.",
      method: "GET",
      path: "/reviews/search.json",
      operationId: "search_reviews",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<MoviesResponse> =>
          client.searchReviews({
            query: parsed.query,
            criticsPick: parsed.criticsPick,
            reviewer: parsed.reviewer,
            publicationDate: parsed.publicationDate,
            openingDate: parsed.openingDate,
            offset: parsed.offset,
            order: parsed.order,
          })
        ),
    },
    {
      name: "get_reviews",
      description:
        "Retrieve all movie reviews or only current NYT Critics' Picks from GET /reviews/{resource-type}.json, with optional offset and sort order.",
      method: "GET",
      path: "/reviews/{resource-type}.json",
      operationId: "get_reviews_by_resource_type",
      inputSchema: reviewsSchema,
      handler: (input) =>
        run(reviewsSchema, input, async (parsed): Promise<MoviesResponse> =>
          client.getReviews({
            resourceType: parsed.resourceType,
            offset: parsed.offset,
            order: parsed.order,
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

export type { ClientOptions, Critic, CriticsResponse, Movie, MoviesResponse };
