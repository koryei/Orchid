import { z } from "zod";
import { CustomSearchClient, type ClientOptions, type SearchResponse } from "./client.js";

export const SearchInput = z
  .object({
    customConfig: z
      .string()
      .min(1)
      .describe("The identifier for the custom search configuration that scopes the results."),
    q: z
      .string()
      .min(1)
      .describe("The user's search query term. May contain Bing advanced operators such as site:."),
    apiKey: z
      .string()
      .min(1)
      .optional()
      .describe("Cognitive Services subscription key. Overrides the key configured on the client."),
    cc: z
      .string()
      .length(2)
      .optional()
      .describe('2-character country code. This API supports only "us"; mutually exclusive with mkt.'),
    count: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("Number of search results to return. Defaults to 10, maximum 50."),
    mkt: z
      .string()
      .min(1)
      .optional()
      .describe("Market code such as en-US. Mutually exclusive with cc."),
    offset: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Zero-based number of results to skip before returning results."),
    safeSearch: z
      .enum(["Off", "Moderate", "Strict"])
      .optional()
      .describe("Filter used to filter adult content. Defaults to Moderate."),
    setLang: z
      .string()
      .min(1)
      .optional()
      .describe("ISO 639-1 language code used for user interface strings."),
    textDecorations: z
      .boolean()
      .optional()
      .describe("Whether display strings should contain decoration markers such as hit highlighting."),
    textFormat: z
      .enum(["Raw", "Html"])
      .optional()
      .describe("Marker type used for text decorations: Raw unicode characters or HTML tags."),
    acceptLanguage: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-delimited list of languages for user interface strings; requires cc."),
  })
  .strict();

export type SearchInput = z.infer<typeof SearchInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<SearchResponse>;
}

export function createSearchTool(options: ClientOptions = {}): McpTool<SearchInput> {
  return {
    name: "custom_search",
    description:
      "Send a search query to Bing Custom Search and return the web pages found in a custom view of the web, with query context and paging metadata.",
    method: "GET",
    path: "/search",
    operationId: "CustomInstance_Search",
    inputSchema: SearchInput,
    handler: async (input: SearchInput): Promise<SearchResponse> => {
      const parsed = SearchInput.parse(input);
      const client = new CustomSearchClient({
        ...options,
        apiKey: parsed.apiKey ?? options.apiKey,
      });
      return client.search({
        customConfig: parsed.customConfig,
        q: parsed.q,
        cc: parsed.cc,
        count: parsed.count,
        mkt: parsed.mkt,
        offset: parsed.offset,
        safeSearch: parsed.safeSearch,
        setLang: parsed.setLang,
        textDecorations: parsed.textDecorations,
        textFormat: parsed.textFormat,
        headers: parsed.acceptLanguage ? { acceptLanguage: parsed.acceptLanguage } : undefined,
      });
    },
  };
}

export const MCP_TOOLS: readonly McpTool<SearchInput>[] = [createSearchTool()];

export function findTool(name: string): McpTool<SearchInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
