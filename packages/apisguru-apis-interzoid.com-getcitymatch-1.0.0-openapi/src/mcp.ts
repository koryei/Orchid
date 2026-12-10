import { z } from "zod";
import { CityMatchClient, type CityMatchResult, type ClientOptions } from "./client.js";

export const GetCityMatchInput = z
  .object({
    license: z.string().min(1).describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    city: z.string().min(1).describe("City name from which to generate similarity key"),
  })
  .strict();

export type GetCityMatchInput = z.infer<typeof GetCityMatchInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CityMatchResult>;
}

export function createGetCityMatchTool(options: ClientOptions = {}): McpTool<GetCityMatchInput> {
  return {
    name: "get_city_match",
    description:
      "Gets a similarity key for matching purposes for city name data, useful for deduplication, fuzzy matching, or merging datasets.",
    method: "GET",
    path: "/getcitymatch",
    operationId: "getcitymatch",
    inputSchema: GetCityMatchInput,
    handler: async (input: GetCityMatchInput): Promise<CityMatchResult> => {
      const parsed = GetCityMatchInput.parse(input);
      const client = new CityMatchClient(options);
      return client.getCityMatch(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetCityMatchInput>[] = [createGetCityMatchTool()];

export function findTool(name: string): McpTool<GetCityMatchInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
