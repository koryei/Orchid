/**
 * Semantic MCP server for the Peel Tune-in API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { PeelTuneinClient, type ClientOptions, type JsonValue } from "./client.js";

const showIdSchema = z.string().min(1).describe("Unique ID for a show.");
const timeWindowSchema = z
  .string()
  .regex(/^\d+$/, { message: "timeWindow must be a whole number of seconds" })
  .describe("Time window in seconds (default is 2 hours).");
const limitSchema = z
  .string()
  .regex(/^\d+$/, { message: "limit must be a whole number" })
  .describe("Number of trending shows (default is 20).");

/** Query input for GET /hashtag/related. */
export const relatedHashtagsInput = z
  .object({
    showID: showIdSchema,
    timeWindow: timeWindowSchema.optional(),
  })
  .strict();

/** Query input for GET /hashtag/trendingShows. */
export const trendingShowsInput = z
  .object({
    limit: limitSchema.optional(),
    timeWindow: timeWindowSchema.optional(),
  })
  .strict();

/** Query input for GET /hashtag/tuneinlinks. */
export const tuneinLinksInput = z
  .object({
    tweet: z.string().min(1).describe("Text from a social networking conversation.").optional(),
    hashtags: z.string().min(1).describe("Comma separated list of hashtags and @mentions.").optional(),
    showID: showIdSchema.optional(),
  })
  .strict()
  .refine((value) => value.tweet !== undefined || value.hashtags !== undefined || value.showID !== undefined, {
    message: "Provide at least one of tweet, hashtags or showID",
  });

/** Input for GET /health: the operation takes no parameters. */
export const healthInput = z.object({}).strict();

/** Path input for GET /status/{showID}. */
export const statusesInput = z
  .object({
    showID: showIdSchema,
  })
  .strict();

export type RelatedHashtagsInput = z.infer<typeof relatedHashtagsInput>;
export type TrendingShowsInput = z.infer<typeof trendingShowsInput>;
export type TuneinLinksInput = z.infer<typeof tuneinLinksInput>;
export type HealthInput = z.infer<typeof healthInput>;
export type StatusesInput = z.infer<typeof statusesInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: PeelTuneinClient): readonly McpTool[] {
  return [
    {
      name: "peel_related_hashtags",
      description:
        "Returns any official hashtag and any hashtags which were learned within the most recent time window for the show.",
      method: "GET",
      path: "/hashtag/related",
      operationId: "getRelatedHashtags",
      inputSchema: relatedHashtagsInput,
      handler: async (input: unknown): Promise<JsonValue> =>
        client.getRelatedHashtags(relatedHashtagsInput.parse(input)),
    },
    {
      name: "peel_trending_shows",
      description: "Gets trending shows, optionally bounded by a limit and a time window in seconds.",
      method: "GET",
      path: "/hashtag/trendingShows",
      operationId: "getTrendingShows",
      inputSchema: trendingShowsInput,
      handler: async (input: unknown): Promise<JsonValue> => client.getTrendingShows(trendingShowsInput.parse(input)),
    },
    {
      name: "peel_tunein_links",
      description:
        "Gets tune-in URLs from either a tweet, hashtags, @mentions or a show ID; the best matching URLs are returned first.",
      method: "GET",
      path: "/hashtag/tuneinlinks",
      operationId: "getTuneinLinks",
      inputSchema: tuneinLinksInput,
      handler: async (input: unknown): Promise<JsonValue> => client.getTuneinLinks(tuneinLinksInput.parse(input)),
    },
    {
      name: "peel_health",
      description: "Get health of the Tune-in service, which includes its uptime.",
      method: "GET",
      path: "/health",
      operationId: "getHealth",
      inputSchema: healthInput,
      handler: async (input: unknown): Promise<JsonValue> => {
        healthInput.parse(input);
        return client.getHealth();
      },
    },
    {
      name: "peel_statuses",
      description: "Gets the last 100 statuses (tweets) for this show.",
      method: "GET",
      path: "/status/{showID}",
      operationId: "getStatuses",
      inputSchema: statusesInput,
      handler: async (input: unknown): Promise<JsonValue> => client.getStatuses(statusesInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new PeelTuneinClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new PeelTuneinClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
