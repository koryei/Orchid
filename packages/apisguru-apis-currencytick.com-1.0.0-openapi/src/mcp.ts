import { z } from "zod";
import {
  CurrencytickClient,
  type ClientOptions,
  type ExchangeRate,
  type HealthStatus,
} from "./client.js";

export const HealthcheckInput = z.object({}).strict();

export type HealthcheckInput = z.infer<typeof HealthcheckInput>;

export const HistoricalExchangeRateInput = z
  .object({
    apikey: z.string().min(1).describe("Authentication key issued by Currencytick."),
    base: z.string().min(1).describe("The source currency code, for example USD."),
    target: z.string().min(1).describe("The target currency code, for example EUR."),
    date: z.string().min(1).describe("The date to get the exchange rate for, formatted YYYY-MM-DD."),
  })
  .strict();

export type HistoricalExchangeRateInput = z.infer<typeof HistoricalExchangeRateInput>;

export const LiveCurrencyExchangeRateInput = z
  .object({
    apikey: z.string().min(1).describe("Authentication key issued by Currencytick."),
    base: z.string().min(1).describe("The source currency code, for example USD."),
    target: z.string().min(1).describe("The target currency code, for example EUR."),
    amount: z.number().positive().optional().describe("The amount to convert. Defaults to 1."),
  })
  .strict();

export type LiveCurrencyExchangeRateInput = z.infer<typeof LiveCurrencyExchangeRateInput>;

export const ListOfSupportedCurrenciesInput = z
  .object({
    apikey: z.string().min(1).describe("Authentication key issued by Currencytick."),
  })
  .strict();

export type ListOfSupportedCurrenciesInput = z.infer<typeof ListOfSupportedCurrenciesInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createHealthcheckTool(
  options: ClientOptions = {}
): McpTool<HealthcheckInput, HealthStatus> {
  return {
    name: "healthcheck",
    description:
      "Check that the Currencytick service is up. Returns { status: 'up' } when healthy, otherwise a payload listing the failed services.",
    method: "GET",
    path: "/healthcheck",
    operationId: "healthcheck",
    inputSchema: HealthcheckInput,
    handler: async (input: HealthcheckInput): Promise<HealthStatus> => {
      HealthcheckInput.parse(input);
      return new CurrencytickClient(options).healthcheck();
    },
  };
}

export function createHistoricalExchangeRateTool(
  options: ClientOptions = {}
): McpTool<HistoricalExchangeRateInput, ExchangeRate> {
  return {
    name: "historical_exchange_rate",
    description:
      "Get the exchange rate between two currencies on a specific date. Returns amount, date, from, rate and to.",
    method: "GET",
    path: "/historical",
    operationId: "historicalExchangeRate",
    inputSchema: HistoricalExchangeRateInput,
    handler: async (input: HistoricalExchangeRateInput): Promise<ExchangeRate> => {
      const parsed = HistoricalExchangeRateInput.parse(input);
      return new CurrencytickClient(options).historicalExchangeRate(parsed);
    },
  };
}

export function createLiveCurrencyExchangeRateTool(
  options: ClientOptions = {}
): McpTool<LiveCurrencyExchangeRateInput, ExchangeRate> {
  return {
    name: "live_currency_exchange_rate",
    description:
      "Get the live exchange rate between two currencies, optionally converting a specific amount.",
    method: "GET",
    path: "/live",
    operationId: "liveCurrencyExchangeRate",
    inputSchema: LiveCurrencyExchangeRateInput,
    handler: async (input: LiveCurrencyExchangeRateInput): Promise<ExchangeRate> => {
      const parsed = LiveCurrencyExchangeRateInput.parse(input);
      return new CurrencytickClient(options).liveCurrencyExchangeRate(parsed);
    },
  };
}

export function createListOfSupportedCurrenciesTool(
  options: ClientOptions = {}
): McpTool<ListOfSupportedCurrenciesInput, string[]> {
  return {
    name: "list_of_supported_currencies",
    description:
      "Get the list of supported currencies. Currencytick currently supports 220 currencies.",
    method: "GET",
    path: "/supported_currencies",
    operationId: "listOfSupportedCurrencies",
    inputSchema: ListOfSupportedCurrenciesInput,
    handler: async (input: ListOfSupportedCurrenciesInput): Promise<string[]> => {
      const parsed = ListOfSupportedCurrenciesInput.parse(input);
      return new CurrencytickClient(options).listOfSupportedCurrencies(parsed);
    },
  };
}

export type CurrencytickTool =
  | McpTool<HealthcheckInput, HealthStatus>
  | McpTool<HistoricalExchangeRateInput, ExchangeRate>
  | McpTool<LiveCurrencyExchangeRateInput, ExchangeRate>
  | McpTool<ListOfSupportedCurrenciesInput, string[]>;

export const MCP_TOOLS: readonly CurrencytickTool[] = [
  createHealthcheckTool(),
  createHistoricalExchangeRateTool(),
  createLiveCurrencyExchangeRateTool(),
  createListOfSupportedCurrenciesTool(),
];

export function findTool(name: string): CurrencytickTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
