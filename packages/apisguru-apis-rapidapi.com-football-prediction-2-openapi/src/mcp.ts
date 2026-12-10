import { z } from "zod";
import {
  FootballPredictionClient,
  type ClientOptions,
  type FederationListResponse,
  type MarketListResponse,
  type PerformanceStatsResponse,
  type PredictionsByIdResponse,
  type PredictionsResponse,
} from "./client.js";

const ApiKeyField = z
  .string()
  .min(1)
  .optional()
  .describe("RapidAPI key sent as the X-RapidApi-Key header.");

export const ListFederationsInput = z
  .object({
    apiKey: ApiKeyField,
  })
  .strict();

export const ListMarketsInput = z
  .object({
    apiKey: ApiKeyField,
  })
  .strict();

export const PerformanceStatsInput = z
  .object({
    apiKey: ApiKeyField,
  })
  .strict();

export const ListPredictionsInput = z
  .object({
    apiKey: ApiKeyField,
    federation: z
      .string()
      .min(1)
      .optional()
      .describe("Federation filter, for example UEFA or CONMEBOL."),
    market: z
      .string()
      .min(1)
      .optional()
      .describe("Prediction market filter, for example over_25 or btts."),
    iso_date: z
      .string()
      .min(1)
      .optional()
      .describe("ISO date (YYYY-MM-DD) to fetch predictions for a specific day."),
    page: z.number().int().positive().optional().describe("1-based page of results."),
  })
  .strict();

export const ListPredictionsByMatchInput = z
  .object({
    id: z.union([z.number().int().nonnegative(), z.string().min(1)]).describe("Match id."),
    apiKey: ApiKeyField,
  })
  .strict();

export type ListFederationsInput = z.infer<typeof ListFederationsInput>;
export type ListMarketsInput = z.infer<typeof ListMarketsInput>;
export type PerformanceStatsInput = z.infer<typeof PerformanceStatsInput>;
export type ListPredictionsInput = z.infer<typeof ListPredictionsInput>;
export type ListPredictionsByMatchInput = z.infer<typeof ListPredictionsByMatchInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createListFederationsTool(
  options: ClientOptions = {}
): McpTool<ListFederationsInput, FederationListResponse> {
  return {
    name: "list_federations",
    description: "List every football federation supported by the prediction API.",
    method: "GET",
    path: "/api/v2/list-federations",
    operationId: "listFederations",
    inputSchema: ListFederationsInput,
    handler: async (input) => {
      const parsed = ListFederationsInput.parse(input);
      return new FootballPredictionClient(options).listFederations(parsed.apiKey);
    },
  };
}

export function createListMarketsTool(options: ClientOptions = {}): McpTool<ListMarketsInput, MarketListResponse> {
  return {
    name: "list_markets",
    description: "List all prediction markets plus those allowed for the current subscription.",
    method: "GET",
    path: "/api/v2/list-markets",
    operationId: "listMarkets",
    inputSchema: ListMarketsInput,
    handler: async (input) => {
      const parsed = ListMarketsInput.parse(input);
      return new FootballPredictionClient(options).listMarkets(parsed.apiKey);
    },
  };
}

export function createPerformanceStatsTool(
  options: ClientOptions = {}
): McpTool<PerformanceStatsInput, PerformanceStatsResponse> {
  return {
    name: "performance_stats",
    description: "Return prediction accuracy and hit/miss details for the last 1, 7, 14 and 30 days.",
    method: "GET",
    path: "/api/v2/performance-stats",
    operationId: "performanceStats",
    inputSchema: PerformanceStatsInput,
    handler: async (input) => {
      const parsed = PerformanceStatsInput.parse(input);
      return new FootballPredictionClient(options).performanceStats(parsed.apiKey);
    },
  };
}

export function createListPredictionsTool(
  options: ClientOptions = {}
): McpTool<ListPredictionsInput, PredictionsResponse> {
  return {
    name: "list_predictions",
    description: "Fetch upcoming football predictions, optionally filtered by federation, market, date or page.",
    method: "GET",
    path: "/api/v2/predictions",
    operationId: "listPredictions",
    inputSchema: ListPredictionsInput,
    handler: async (input) => {
      const parsed = ListPredictionsInput.parse(input);
      return new FootballPredictionClient(options).listPredictions(parsed.apiKey, {
        federation: parsed.federation,
        market: parsed.market,
        iso_date: parsed.iso_date,
        page: parsed.page,
      });
    },
  };
}

export function createListPredictionsByMatchTool(
  options: ClientOptions = {}
): McpTool<ListPredictionsByMatchInput, PredictionsByIdResponse> {
  return {
    name: "list_predictions_by_match",
    description: "Return every prediction recorded for a single match id.",
    method: "GET",
    path: "/api/v2/predictions/{id}",
    operationId: "listPredictionsByMatch",
    inputSchema: ListPredictionsByMatchInput,
    handler: async (input) => {
      const parsed = ListPredictionsByMatchInput.parse(input);
      return new FootballPredictionClient(options).listPredictionsByMatch(parsed.id, parsed.apiKey);
    },
  };
}

export type AnyMcpTool = McpTool<Record<string, unknown>, unknown>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createListFederationsTool() as unknown as AnyMcpTool,
  createListMarketsTool() as unknown as AnyMcpTool,
  createPerformanceStatsTool() as unknown as AnyMcpTool,
  createListPredictionsTool() as unknown as AnyMcpTool,
  createListPredictionsByMatchTool() as unknown as AnyMcpTool,
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
