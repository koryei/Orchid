import { z } from "zod";
import { EsgRatingClient, type ClientOptions, type EsgRatingPage } from "./client.js";

export const SearchInput = z
  .object({
    apiKey: z.string().min(1).describe("ESG Enterprise API token passed as the token query parameter."),
    q: z.string().min(1).describe("Company name or stock symbol to look up."),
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
  readonly handler: (input: TInput) => Promise<EsgRatingPage>;
}

export function createSearchTool(options: ClientOptions = {}): McpTool<SearchInput> {
  return {
    name: "search_esg_ratings",
    description:
      "List all company ESG Ratings: returns the total ESG score plus the environment, social and governance sub-scores for a company name or stock symbol.",
    method: "GET",
    path: "/search",
    operationId: "search",
    inputSchema: SearchInput,
    handler: async (input: SearchInput): Promise<EsgRatingPage> => {
      const parsed = SearchInput.parse(input);
      const client = new EsgRatingClient(options);
      return client.search(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<SearchInput>[] = [createSearchTool()];

export function findTool(name: string): McpTool<SearchInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
