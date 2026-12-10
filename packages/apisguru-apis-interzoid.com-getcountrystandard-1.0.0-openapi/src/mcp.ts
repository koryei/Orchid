import { z } from "zod";
import { CountryStandardClient, type ClientOptions, type CountryStandardResponse } from "./client.js";

export const GetCountryStandardInput = z
  .object({
    license: z
      .string()
      .min(1)
      .describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    country: z
      .string()
      .min(1)
      .describe("Country name from which to retrieve the standardized version"),
  })
  .strict();

export type GetCountryStandardInput = z.infer<typeof GetCountryStandardInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CountryStandardResponse>;
}

export function createGetCountryStandardTool(
  options: ClientOptions = {}
): McpTool<GetCountryStandardInput> {
  return {
    name: "get_country_standard",
    description:
      "Standardize a country name to the canonical Interzoid country standard for a given permutation of the input name.",
    method: "GET",
    path: "/getcountrystandard",
    operationId: "getcountrystandard",
    inputSchema: GetCountryStandardInput,
    handler: async (input: GetCountryStandardInput): Promise<CountryStandardResponse> => {
      const parsed = GetCountryStandardInput.parse(input);
      const client = new CountryStandardClient(options);
      return client.getCountryStandard(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetCountryStandardInput>[] = [
  createGetCountryStandardTool(),
];

export function findTool(name: string): McpTool<GetCountryStandardInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
