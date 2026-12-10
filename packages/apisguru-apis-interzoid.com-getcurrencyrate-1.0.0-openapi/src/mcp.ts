import { z } from "zod";
import { InterzoidClient, type ClientOptions, type CurrencyRate } from "./client.js";

export const GetCurrencyRateInput = z
  .object({
    license: z
      .string()
      .min(1)
      .describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    symbol: z
      .string()
      .min(1)
      .describe("Three-letter currency symbol to retrieve the current rate for, for example EUR, GBP, JPY or AUD."),
  })
  .strict();

export type GetCurrencyRateInput = z.infer<typeof GetCurrencyRateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CurrencyRate>;
}

export function createGetCurrencyRateTool(options: ClientOptions = {}): McpTool<GetCurrencyRateInput> {
  return {
    name: "get_currency_rate",
    description:
      "Gets a foreign currency rate for one US Dollar: returns the rate, country, currency name and code for a three-letter currency symbol.",
    method: "GET",
    path: "/getcurrencyrate",
    operationId: "getcurrencyrate",
    inputSchema: GetCurrencyRateInput,
    handler: async (input: GetCurrencyRateInput): Promise<CurrencyRate> => {
      const parsed = GetCurrencyRateInput.parse(input);
      const client = new InterzoidClient(options);
      return client.getCurrencyRate(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetCurrencyRateInput>[] = [createGetCurrencyRateTool()];

export function findTool(name: string): McpTool<GetCurrencyRateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
