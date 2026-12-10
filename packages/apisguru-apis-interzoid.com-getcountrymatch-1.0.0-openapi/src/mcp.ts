import { z } from "zod";
import { CountryMatchClient, type ClientOptions, type CountryMatchResult } from "./client.js";

export const GetCountryMatchInput = z
  .object({
    license: z.string().min(1).describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    country: z.string().min(1).describe("Country name from which to generate similarity key"),
  })
  .strict();

export type GetCountryMatchInput = z.infer<typeof GetCountryMatchInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CountryMatchResult>;
}

export function createGetCountryMatchTool(options: ClientOptions = {}): McpTool<GetCountryMatchInput> {
  return {
    name: "get_country_match",
    description:
      "Gets a similarity key for matching purposes for country name data, useful for deduplication, fuzzy matching and dataset merging.",
    method: "GET",
    path: "/getcountrymatch",
    operationId: "getcountrymatch",
    inputSchema: GetCountryMatchInput,
    handler: async (input: GetCountryMatchInput): Promise<CountryMatchResult> => {
      const parsed = GetCountryMatchInput.parse(input);
      const client = new CountryMatchClient(options);
      return client.getCountryMatch(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetCountryMatchInput>[] = [createGetCountryMatchTool()];

export function findTool(name: string): McpTool<GetCountryMatchInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
