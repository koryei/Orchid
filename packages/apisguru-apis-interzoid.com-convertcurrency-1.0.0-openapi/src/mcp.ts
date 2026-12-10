import { z } from "zod";
import { ConvertCurrencyClient, type ClientOptions, type ConvertCurrencyResult } from "./client.js";

export const ConvertCurrencyInput = z
  .object({
    license: z.string().min(1).describe("Your Interzoid license API key. Register at www.interzoid.com/register"),
    from: z.string().min(1).describe("Currency symbol for the converted from amount, for example EUR or GBP"),
    to: z.string().min(1).describe("Currency symbol for the converted to amount, for example USD or JPY"),
    amount: z.string().min(1).describe("The amount of currency to be converted, as a decimal string"),
  })
  .strict();

export type ConvertCurrencyInput = z.infer<typeof ConvertCurrencyInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<ConvertCurrencyResult>;
}

export function createConvertCurrencyTool(options: ClientOptions = {}): McpTool<ConvertCurrencyInput> {
  return {
    name: "convert_currency",
    description:
      "Converts an amount in one currency (EUR, GBP, CNY, JPY, AUD, etc.) to that of another currency using current foreign exchange rates.",
    method: "GET",
    path: "/convertcurrency",
    operationId: "convertcurrency",
    inputSchema: ConvertCurrencyInput,
    handler: async (input: ConvertCurrencyInput): Promise<ConvertCurrencyResult> => {
      const parsed = ConvertCurrencyInput.parse(input);
      const client = new ConvertCurrencyClient(options);
      return client.convertCurrency(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ConvertCurrencyInput>[] = [createConvertCurrencyTool()];

export function findTool(name: string): McpTool<ConvertCurrencyInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
