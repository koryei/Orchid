import { z } from "zod";
import { CityStandardClient, type CityStandardResponse, type ClientOptions } from "./client.js";

export const GetCityStandardInput = z
  .object({
    license: z
      .string()
      .min(1)
      .describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    city: z
      .string()
      .min(1)
      .describe("City name from which to retrieve the standardized version"),
  })
  .strict();

export type GetCityStandardInput = z.infer<typeof GetCityStandardInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CityStandardResponse>;
}

export function createGetCityStandardTool(options: ClientOptions = {}): McpTool<GetCityStandardInput> {
  return {
    name: "get_city_standard",
    description:
      "Gets a pre-selected city name standard for US and international cities for various permutations of a given city name.",
    method: "GET",
    path: "/getcitystandard",
    operationId: "getcitystandard",
    inputSchema: GetCityStandardInput,
    handler: async (input: GetCityStandardInput): Promise<CityStandardResponse> => {
      const parsed = GetCityStandardInput.parse(input);
      const client = new CityStandardClient(options);
      return client.getCityStandard(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetCityStandardInput>[] = [createGetCityStandardTool()];

export function findTool(name: string): McpTool<GetCityStandardInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
