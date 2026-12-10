import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AggregationAudioItemListDocument,
  type AudioItemListDocument,
  type ChannelsDocument,
  type OrganizationCategoryAudioListDocument,
  type OrganizationOverviewDocument,
  type SearchListDocument,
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

/** Semantic MCP server exposing every operation of the NPR Listening Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-npr.org-listening-2-swagger";
const SERVER_VERSION = "2";

const channelSchema = z
  .enum([
    "npr",
    "followed",
    "recommended",
    "emailstories",
    "emailprograms",
    "lapsedusersemail",
    "ongoing email",
    "newscasts",
    "shows",
  ])
  .describe("Focus of the recommendations; channel `npr` is recommended for most use cases");

const aggregationSchema = z
  .object({
    aggId: z.number().int().positive().describe("ID of an aggregation such as a program or podcast"),
    startNum: z.number().int().min(0).optional().describe("Result to start with when paging through episodes"),
  })
  .strict();

const channelsSchema = z
  .object({
    exploreOnly: z.boolean().optional().describe("Return only channels shown in the client Explore view"),
  })
  .strict();

const historySchema = z.object({}).strict();

const organizationCategorySchema = z
  .object({
    orgId: z.number().int().positive().describe("ID of an organization, such as an NPR One station"),
    category: z.enum(["newscast", "story", "podcast"]).describe("Category of content to fetch"),
  })
  .strict();

const organizationOverviewSchema = z
  .object({
    orgId: z.number().int().positive().describe("ID of an organization, such as an NPR One station"),
  })
  .strict();

const promoSchema = z.object({}).strict();

const ratingDataSchema = z
  .object({
    mediaId: z.string().regex(/^\d{3,}:[\w-]{5,}$/).describe("Media id as given by the media object"),
    origin: z.string().regex(/^[A-Z0-9_]{2,10}$/).describe("How the recommendation was generated"),
    rating: z.string().regex(/^[A-Z0-9_]{2,10}$/).describe("Rating value, e.g. START, THUMBUP, SKIP"),
    elapsed: z.number().int().min(0).max(9999).describe("Seconds of playback elapsed"),
    duration: z.number().int().min(0).max(9999).describe("Expected duration of the audio in seconds"),
    timestamp: z.string().describe("ISO-8601 date/time of the rating"),
    channel: z.string().describe("Channel the media item was pulled from"),
    cohort: z.string().describe("Primary cohort of the current user"),
    affiliations: z.array(z.record(z.string(), z.unknown())).optional().describe("Opaque affiliation data echoed back"),
  })
  .strict();

const postRatingSchema = z
  .object({
    ratings: z.array(ratingDataSchema).min(1).describe("RatingData objects describing the user's ratings"),
    recommend: z.boolean().optional().describe("When true, a new recommendation is returned with the response"),
    channel: channelSchema.optional(),
    advertisingId: z.string().min(1).optional().describe("Device-specific advertising identifier"),
  })
  .strict();

const recommendationsSchema = z
  .object({
    channel: channelSchema.optional(),
    sharedMediaId: z.string().min(1).optional().describe("Media shared directly with the user"),
    notifiedMediaId: z.string().min(1).optional().describe("Media the user was notified about"),
  })
  .strict();

const searchSchema = z
  .object({
    searchTerms: z.string().min(1).describe("Search terms, may include URL-encoded punctuation"),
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
      name: "get_aggregation_recommendations",
      description:
        "Get recent audio items and aggregation metadata for a program or podcast aggregation (GET /v2/aggregation/{aggId}/recommendations).",
      method: "GET",
      path: "/v2/aggregation/{aggId}/recommendations",
      operationId: "getAggRecommendations",
      inputSchema: aggregationSchema,
      handler: (input) =>
        run(aggregationSchema, input, (parsed): Promise<AggregationAudioItemListDocument> =>
          client.getAggregationRecommendations({ aggId: parsed.aggId, startNum: parsed.startNum })
        ),
    },
    {
      name: "get_channels",
      description: "List the channels that focus the content returned by the recommendations endpoint (GET /v2/channels).",
      method: "GET",
      path: "/v2/channels",
      operationId: "getChannels",
      inputSchema: channelsSchema,
      handler: (input) =>
        run(channelsSchema, input, (parsed): Promise<ChannelsDocument> =>
          client.getChannels({ exploreOnly: parsed.exploreOnly })
        ),
    },
    {
      name: "get_history",
      description: "Get the recently-rated audio recommendations the logged-in user has consumed (GET /v2/history).",
      method: "GET",
      path: "/v2/history",
      operationId: "getHistory",
      inputSchema: historySchema,
      handler: (input) => run(historySchema, input, (): Promise<AudioItemListDocument> => client.getHistory()),
    },
    {
      name: "get_organization_category",
      description:
        "Get recommendations for one category of content from an organization (GET /v2/organizations/{orgId}/categories/{category}/recommendations).",
      method: "GET",
      path: "/v2/organizations/{orgId}/categories/{category}/recommendations",
      operationId: "getOrganizationCategory",
      inputSchema: organizationCategorySchema,
      handler: (input) =>
        run(organizationCategorySchema, input, (parsed): Promise<OrganizationCategoryAudioListDocument> =>
          client.getOrganizationCategory({ orgId: parsed.orgId, category: parsed.category })
        ),
    },
    {
      name: "get_organization_overview",
      description:
        "Get details about an organization plus lists of its recent audio items (GET /v2/organizations/{orgId}/recommendations).",
      method: "GET",
      path: "/v2/organizations/{orgId}/recommendations",
      operationId: "getOrganizationOverview",
      inputSchema: organizationOverviewSchema,
      handler: (input) =>
        run(organizationOverviewSchema, input, (parsed): Promise<OrganizationOverviewDocument> =>
          client.getOrganizationOverview({ orgId: parsed.orgId })
        ),
    },
    {
      name: "get_promo",
      description:
        "Retrieve the most recent promo audio the logged-in user heard but did not act on (GET /v2/promo/recommendations).",
      method: "GET",
      path: "/v2/promo/recommendations",
      operationId: "getPromo",
      inputSchema: promoSchema,
      handler: (input) => run(promoSchema, input, (): Promise<AudioItemListDocument> => client.getPromo()),
    },
    {
      name: "post_rating",
      description:
        "Submit ratings for media previously recommended to the logged-in user, optionally returning the next recommendation (POST /v2/ratings).",
      method: "POST",
      path: "/v2/ratings",
      operationId: "postRating",
      inputSchema: postRatingSchema,
      handler: (input) =>
        run(postRatingSchema, input, (parsed): Promise<AudioItemListDocument> =>
          client.postRating({
            ratings: parsed.ratings,
            recommend: parsed.recommend,
            channel: parsed.channel,
            advertisingId: parsed.advertisingId,
          })
        ),
    },
    {
      name: "get_recommendations",
      description:
        "Get a list of media recommendations for the logged-in user from NPR's recommendation engine (GET /v2/recommendations).",
      method: "GET",
      path: "/v2/recommendations",
      operationId: "getRecommendations",
      inputSchema: recommendationsSchema,
      handler: (input) =>
        run(recommendationsSchema, input, (parsed): Promise<AudioItemListDocument> =>
          client.getRecommendations(parsed)
        ),
    },
    {
      name: "get_search_recommendations",
      description:
        "Get recent audio and aggregation items matching search terms (GET /v2/search/recommendations).",
      method: "GET",
      path: "/v2/search/recommendations",
      operationId: "getSearchRecommendations",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, (parsed): Promise<SearchListDocument> =>
          client.getSearchRecommendations({ searchTerms: parsed.searchTerms })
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
