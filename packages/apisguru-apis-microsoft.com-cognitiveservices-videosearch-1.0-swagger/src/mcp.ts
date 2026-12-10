import { z } from "zod";
import {
  ApiError,
  VideoSearchClient,
  type ClientOptions,
  type TrendingVideosAnswer,
  type VideoDetailsAnswer,
  type VideoHeaders,
  type VideoParams,
  type VideosAnswer,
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

/** Semantic MCP server exposing every operation of the Video Search API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-microsoft.com-cognitiveservices-videosearch-1.0-swagger";
const SERVER_VERSION = "1.0";

const resolutionSchema = z
  .enum(["All", "SD480p", "HD720p", "HD1080p"])
  .describe("Video resolution filter.");
const safeSearchSchema = z.enum(["Off", "Moderate", "Strict"]).describe("Adult content filter.");
const textFormatSchema = z.enum(["Raw", "Html"]).describe("Marker style used by text decorations.");
const lengthSchema = z.enum(["All", "Short", "Medium", "Long"]).describe("Video length filter.");
const pricingSchema = z.enum(["All", "Free", "Paid"]).describe("Video pricing filter.");
const freshnessSchema = z.enum(["Day", "Week", "Month"]).describe("Discovery recency filter.");
const modulesSchema = z
  .array(z.enum(["All", "RelatedVideos", "VideoResult"]))
  .min(1)
  .describe("Insights to request; sent as a comma-delimited list.");

const queryTextSchema = z
  .string()
  .min(1)
  .describe("The user's search query string (cannot be empty).");
const marketSchema = z.string().min(2).describe("Market code such as en-US.");
const countryCodeSchema = z
  .string()
  .length(2)
  .describe("Two-character country code; only us is supported.");
const languageSchema = z.string().min(2).describe("ISO 639-1 language code for UI strings.");
const videoIdSchema = z.string().min(1).describe("Bing video identifier.");

const headerShape = {
  accept: z
    .string()
    .optional()
    .describe("Response media type: application/json or application/ld+json."),
  acceptLanguage: z.string().optional().describe("Comma-delimited UI languages; requires cc."),
  userAgent: z.string().optional().describe("User agent originating the request."),
  clientId: z.string().optional().describe("X-MSEdge-ClientID value persisted across requests."),
  clientIp: z.string().optional().describe("IPv4 or IPv6 address of the client device."),
  location: z
    .string()
    .optional()
    .describe("Semicolon-delimited lat/long/re location descriptor."),
  bingApisSdk: z
    .literal("true")
    .optional()
    .describe("X-BingApis-SDK header; activate swagger compliance."),
};

const commonShape = {
  cc: countryCodeSchema.optional(),
  mkt: marketSchema.optional(),
  safeSearch: safeSearchSchema.optional(),
  setLang: languageSchema.optional(),
  textDecorations: z.boolean().optional(),
  textFormat: textFormatSchema.optional(),
  ...headerShape,
};

const searchSchema = z
  .object({
    q: queryTextSchema,
    count: z
      .number()
      .int()
      .min(1)
      .max(105)
      .optional()
      .describe("Videos per page (default 35, max 105)."),
    offset: z.number().int().min(0).optional().describe("Zero-based offset for paging."),
    id: videoIdSchema.optional(),
    freshness: freshnessSchema.optional(),
    length: lengthSchema.optional(),
    pricing: pricingSchema.optional(),
    resolution: resolutionSchema.optional(),
    ...commonShape,
  })
  .strict();

const detailsSchema = z
  .object({
    q: queryTextSchema,
    id: videoIdSchema.optional(),
    modules: modulesSchema.optional(),
    resolution: resolutionSchema.optional(),
    ...commonShape,
  })
  .strict();

const trendingSchema = z.object({ ...commonShape }).strict();

type HeaderInput = z.infer<z.ZodObject<typeof headerShape>>;
type CommonInput = z.infer<z.ZodObject<typeof commonShape>>;

function toHeaders(parsed: HeaderInput): VideoHeaders {
  const headers: VideoHeaders = {};
  if (parsed.accept !== undefined) headers.accept = parsed.accept;
  if (parsed.acceptLanguage !== undefined) headers.acceptLanguage = parsed.acceptLanguage;
  if (parsed.userAgent !== undefined) headers.userAgent = parsed.userAgent;
  if (parsed.clientId !== undefined) headers.clientId = parsed.clientId;
  if (parsed.clientIp !== undefined) headers.clientIp = parsed.clientIp;
  if (parsed.location !== undefined) headers.location = parsed.location;
  if (parsed.bingApisSdk !== undefined) headers.bingApisSdk = parsed.bingApisSdk;
  return headers;
}

function toCommonParams(parsed: CommonInput): VideoParams {
  const params: VideoParams = {};
  if (parsed.cc !== undefined) params.cc = parsed.cc;
  if (parsed.mkt !== undefined) params.mkt = parsed.mkt;
  if (parsed.safeSearch !== undefined) params.safeSearch = parsed.safeSearch;
  if (parsed.setLang !== undefined) params.setLang = parsed.setLang;
  if (parsed.textDecorations !== undefined) params.textDecorations = parsed.textDecorations;
  if (parsed.textFormat !== undefined) params.textFormat = parsed.textFormat;
  return params;
}

function withQuery(params: VideoParams, query: string): VideoParams & { q: string } {
  return { ...params, q: query };
}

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
export function createMcpTools(client: VideoSearchClient): readonly McpTool[] {
  return [
    {
      name: "get_video_details",
      description:
        "Get insights about one video, such as related videos, from GET /videos/details (requires q, optionally id and modules).",
      method: "GET",
      path: "/videos/details",
      operationId: "Videos_Details",
      inputSchema: detailsSchema,
      handler: (input) =>
        run(detailsSchema, input, async (parsed): Promise<VideoDetailsAnswer> => {
          const params = withQuery(toCommonParams(parsed), parsed.q);
          if (parsed.id !== undefined) params.id = parsed.id;
          if (parsed.modules !== undefined) params.modules = parsed.modules;
          if (parsed.resolution !== undefined) params.resolution = parsed.resolution;
          return client.getVideoDetails(params, { headers: toHeaders(parsed) });
        }),
    },
    {
      name: "search_videos",
      description:
        "Search Bing for videos matching a query and return paged results from GET /videos/search (count, offset, freshness, length, pricing, resolution filters).",
      method: "GET",
      path: "/videos/search",
      operationId: "Videos_Search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<VideosAnswer> => {
          const params = withQuery(toCommonParams(parsed), parsed.q);
          if (parsed.count !== undefined) params.count = parsed.count;
          if (parsed.offset !== undefined) params.offset = parsed.offset;
          if (parsed.id !== undefined) params.id = parsed.id;
          if (parsed.freshness !== undefined) params.freshness = parsed.freshness;
          if (parsed.length !== undefined) params.length = parsed.length;
          if (parsed.pricing !== undefined) params.pricing = parsed.pricing;
          if (parsed.resolution !== undefined) params.resolution = parsed.resolution;
          return client.searchVideos(params, { headers: toHeaders(parsed) });
        }),
    },
    {
      name: "get_trending_videos",
      description:
        "List videos trending across Bing users, grouped by category, from GET /videos/trending (market, safeSearch, language and text options).",
      method: "GET",
      path: "/videos/trending",
      operationId: "Videos_Trending",
      inputSchema: trendingSchema,
      handler: (input) =>
        run(trendingSchema, input, async (parsed): Promise<TrendingVideosAnswer> =>
          client.getTrendingVideos(toCommonParams(parsed), { headers: toHeaders(parsed) })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VideoSearchClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VideoSearchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VideoSearchClient());

export type { ClientOptions };
