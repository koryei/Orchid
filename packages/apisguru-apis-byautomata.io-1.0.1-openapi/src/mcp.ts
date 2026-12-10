import { z } from "zod";
import {
  MarketIntelligenceClient,
  type ClientOptions,
  type ContentProResponse,
  type SearchResponse,
  type SimilarResponse,
} from "./client.js";

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export const ContentProSearchInput = z
  .object({
    terms: z
      .string()
      .min(1)
      .describe(
        "Comma separated search terms, for example cloud+computing,enterprise,security."
      ),
  })
  .strict();

export const ContentProSimilarTextInput = z
  .object({
    text: z.string().min(1).describe("Any piece of text used to find similar articles and blogs."),
  })
  .strict();

export const SearchInput = z
  .object({
    terms: z
      .string()
      .min(1)
      .describe(
        "Comma separated search terms, for example cloud+computing,enterprise,security."
      ),
    page: z
      .string()
      .min(1)
      .optional()
      .describe("Zero based page of results. Results are returned in batches of about 15 companies."),
  })
  .strict();

export const SimilarInput = z
  .object({
    link: z.string().min(1).describe("Any company website, for example ibm.com or apple.com."),
    page: z
      .string()
      .min(1)
      .optional()
      .describe("Zero based page of results. Results are returned in batches of about 10 companies."),
  })
  .strict();

export type ContentProSearchInput = z.infer<typeof ContentProSearchInput>;
export type ContentProSimilarTextInput = z.infer<typeof ContentProSimilarTextInput>;
export type SearchInput = z.infer<typeof SearchInput>;
export type SimilarInput = z.infer<typeof SimilarInput>;

export function createContentProSearchTool(
  options: ClientOptions = {}
): McpTool<ContentProSearchInput, ContentProResponse> {
  return {
    name: "contentpro_search",
    description:
      "Send search terms to receive the most relevant articles and companies from the ContentPro index.",
    method: "GET",
    path: "/contentpro-search",
    operationId: "get_contentpro_search",
    inputSchema: ContentProSearchInput,
    handler: async (input: ContentProSearchInput): Promise<ContentProResponse> => {
      const parsed = ContentProSearchInput.parse(input);
      return new MarketIntelligenceClient(options).contentProSearch(parsed);
    },
  };
}

export function createContentProSimilarTextTool(
  options: ClientOptions = {}
): McpTool<ContentProSimilarTextInput, ContentProResponse> {
  return {
    name: "contentpro_similar_text",
    description:
      "Accepts an arbitrary piece of text and returns similar articles and blogs written by companies.",
    method: "POST",
    path: "/contentpro-similar-text",
    operationId: "post_contentpro_similar_text",
    inputSchema: ContentProSimilarTextInput,
    handler: async (input: ContentProSimilarTextInput): Promise<ContentProResponse> => {
      const parsed = ContentProSimilarTextInput.parse(input);
      return new MarketIntelligenceClient(options).contentProSimilarText(parsed);
    },
  };
}

export function createSearchTool(
  options: ClientOptions = {}
): McpTool<SearchInput, SearchResponse> {
  return {
    name: "search_companies",
    description:
      "Send search terms to receive the most relevant companies along with text snippets.",
    method: "GET",
    path: "/search",
    operationId: "get_search",
    inputSchema: SearchInput,
    handler: async (input: SearchInput): Promise<SearchResponse> => {
      const parsed = SearchInput.parse(input);
      return new MarketIntelligenceClient(options).search(parsed);
    },
  };
}

export function createSimilarTool(
  options: ClientOptions = {}
): McpTool<SimilarInput, SimilarResponse> {
  return {
    name: "similar_companies",
    description:
      "Send a company website to receive a list of companies related to them, with paging support.",
    method: "GET",
    path: "/similar",
    operationId: "get_similar",
    inputSchema: SimilarInput,
    handler: async (input: SimilarInput): Promise<SimilarResponse> => {
      const parsed = SimilarInput.parse(input);
      return new MarketIntelligenceClient(options).similar(parsed);
    },
  };
}

export const MCP_TOOLS = [
  createContentProSearchTool(),
  createContentProSimilarTextTool(),
  createSearchTool(),
  createSimilarTool(),
] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
