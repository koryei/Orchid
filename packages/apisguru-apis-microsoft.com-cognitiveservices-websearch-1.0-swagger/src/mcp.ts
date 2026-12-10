import { z } from "zod";
import { WebSearchClient, type ClientOptions, type SearchResponse } from "./client.js";

const answerTypeSchema = z.enum([
  "WebPages",
  "Images",
  "SpellSuggestions",
  "News",
  "RelatedSearches",
  "Videos",
  "Computation",
  "TimeZone",
]);

export const WebSearchInput = z
  .object({
    q: z.string().min(1).describe("The user's search query term. May contain Bing advanced operators."),
    answerCount: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("The number of ranked answers that the response should include."),
    cc: z
      .string()
      .length(2)
      .optional()
      .describe("Two character country code of the market, for example us. Mutually exclusive with mkt."),
    count: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("Number of search results to return. Default 10, maximum 50."),
    freshness: z.enum(["Day", "Week", "Month"]).optional().describe("Filter results by discovery age."),
    mkt: z
      .string()
      .min(2)
      .optional()
      .describe("Market in the form <language code>-<country code>, for example en-US."),
    offset: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Zero-based number of results to skip before returning results."),
    promote: z
      .array(answerTypeSchema)
      .optional()
      .describe("Answers to promote regardless of their ranking. Requires answerCount."),
    responseFilter: z.array(answerTypeSchema).optional().describe("Answers to include in the response."),
    safeSearch: z.enum(["Off", "Moderate", "Strict"]).optional().describe("Filter used to filter adult content."),
    setLang: z.string().min(2).optional().describe("ISO 639-1 language code for user interface strings."),
    textDecorations: z
      .boolean()
      .optional()
      .describe("Whether display strings may contain decoration markers such as hit highlighting."),
    textFormat: z.enum(["Raw", "Html"]).optional().describe("Type of markers used for text decorations."),
    accept: z.string().optional().describe("Media type, application/json or application/ld+json."),
    acceptLanguage: z.string().optional().describe("Comma delimited list of preferred languages."),
    pragma: z.string().optional().describe("Set to no-cache to prevent cached content."),
    userAgent: z.string().optional().describe("User agent originating the request."),
    clientId: z.string().optional().describe("Bing generated client identifier for consistent behavior."),
    clientIp: z.string().optional().describe("IPv4 or IPv6 address of the client device."),
    location: z
      .string()
      .optional()
      .describe("Semicolon delimited key/value pairs describing the client's geographical location."),
    bingApisSdk: z.literal("true").optional().describe("Activates swagger compliance header."),
  })
  .strict();

export type WebSearchInput = z.infer<typeof WebSearchInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<SearchResponse>;
}

export function createWebSearchTool(options: ClientOptions = {}): McpTool<WebSearchInput> {
  return {
    name: "web_search",
    description:
      "Send a search query to Bing and get back search results that include links to webpages, images, news, videos and related searches.",
    method: "GET",
    path: "/search",
    operationId: "Web_Search",
    inputSchema: WebSearchInput,
    handler: async (input: WebSearchInput): Promise<SearchResponse> => {
      const parsed = WebSearchInput.parse(input);
      const client = new WebSearchClient(options);
      return client.webSearch(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<WebSearchInput>[] = [createWebSearchTool()];

export function findTool(name: string): McpTool<WebSearchInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
