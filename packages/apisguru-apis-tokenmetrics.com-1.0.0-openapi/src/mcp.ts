import { z } from "zod";
import { TokenMetricsClient, type ClientOptions, type TokenMetricsResponse } from "./client.js";

export interface McpTool<TSchema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: TSchema;
  readonly handler: (input: z.input<TSchema>) => Promise<TokenMetricsResponse>;
}

interface ToolSpec<TSchema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: TSchema;
  readonly invoke: (client: TokenMetricsClient, input: z.output<TSchema>) => Promise<TokenMetricsResponse>;
}

function defineTool<TSchema extends z.ZodTypeAny>(
  spec: ToolSpec<TSchema>,
  options: ClientOptions = {},
): McpTool<TSchema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: z.input<TSchema>): Promise<TokenMetricsResponse> => {
      const parsed = spec.inputSchema.parse(input);
      const client = new TokenMetricsClient(options);
      return spec.invoke(client, parsed);
    },
  };
}

const tokensField = z
  .string()
  .min(1)
  .optional()
  .describe('Comma separated token ids to filter on, for example "3375, 3306".');
const limitField = z
  .number()
  .int()
  .positive()
  .optional()
  .describe("Maximum number of rows to return.");
const startDateField = z
  .string()
  .min(1)
  .optional()
  .describe("Inclusive start date in YYYY-MM-DD format.");
const endDateField = z
  .string()
  .min(1)
  .optional()
  .describe("Inclusive end date in YYYY-MM-DD format.");

export const CorrelationInput = z
  .object({ tokens: tokensField, limit: limitField })
  .strict();

export const IndicesInput = z
  .object({
    exchanges: z.string().min(1).optional().describe('Exchange filter, for example "binance".'),
    timeHorizon: z.string().min(1).optional().describe('Time horizon, for example "daily".'),
    lowCap: z.boolean().optional().describe("Restrict the result to low market cap indices."),
    startDate: startDateField,
    endDate: endDateField,
    limit: limitField,
  })
  .strict();

export const InvestorGradesInput = z
  .object({ tokens: tokensField, startDate: startDateField, endDate: endDateField, limit: limitField })
  .strict();

export const MarketIndicatorInput = z
  .object({ startDate: startDateField, endDate: endDateField, limit: limitField })
  .strict();

export const PriceInput = z
  .object({
    tokens: tokensField,
    startDate: startDateField,
    endDate: endDateField,
    limit: limitField,
    page: z.number().int().positive().optional().describe("One-based page number for pagination."),
  })
  .strict();

export const PricePredictionInput = z
  .object({
    tokens: tokensField,
    date: z.string().min(1).optional().describe("Prediction date in YYYY-MM-DD format."),
    limit: limitField,
  })
  .strict();

export const QuantmetricsTier1Input = z
  .object({
    tokens: tokensField,
    date: z.string().min(1).optional().describe("Metric date in YYYY-MM-DD format."),
    limit: limitField,
  })
  .strict();

export const QuantmetricsTier2Input = z
  .object({
    tokens: tokensField,
    date: z.string().min(1).optional().describe("Metric date in YYYY-MM-DD format."),
    limit: limitField,
  })
  .strict();

export const ResistanceSupportInput = z
  .object({ tokens: tokensField, startDate: startDateField, endDate: endDateField, limit: limitField })
  .strict();

export const ScenarioAnalysisInput = z
  .object({ tokens: tokensField, limit: limitField })
  .strict();

export const SentimentsInput = z
  .object({ tokens: tokensField, startDate: startDateField, endDate: endDateField, limit: limitField })
  .strict();

export const TokensInput = z
  .object({
    tokenIds: z.string().min(1).optional().describe('Comma separated numeric token ids, for example "3375, 3306".'),
    tokenNames: z.string().min(1).optional().describe('Comma separated token names, for example "Hivemapper, Sei_Network".'),
    tokenSymbols: z.string().min(1).optional().describe('Comma separated token symbols, for example "bds, btc".'),
  })
  .strict();

export const TraderGradesInput = z
  .object({ tokens: tokensField, startDate: startDateField, endDate: endDateField, limit: limitField })
  .strict();

export const TradingIndicatorInput = z
  .object({ tokens: tokensField, limit: limitField })
  .strict();

export function createCorrelationTool(options: ClientOptions = {}): McpTool<typeof CorrelationInput> {
  return defineTool(
    {
      name: "correlation",
      description: "Compute the correlation matrix between the requested tokens.",
      method: "GET",
      path: "/v1/correlation",
      operationId: "correlation",
      inputSchema: CorrelationInput,
      invoke: (client, input) => client.correlation(input),
    },
    options,
  );
}

export function createIndicesTool(options: ClientOptions = {}): McpTool<typeof IndicesInput> {
  return defineTool(
    {
      name: "indices",
      description: "List Token Metrics index snapshots for an exchange and time horizon.",
      method: "GET",
      path: "/v1/indices",
      operationId: "indices",
      inputSchema: IndicesInput,
      invoke: (client, input) => client.indices(input),
    },
    options,
  );
}

export function createInvestorGradesTool(options: ClientOptions = {}): McpTool<typeof InvestorGradesInput> {
  return defineTool(
    {
      name: "investor_grades",
      description: "Return investor grades for the requested tokens over a date range.",
      method: "GET",
      path: "/v1/investor-grades",
      operationId: "investorGrades",
      inputSchema: InvestorGradesInput,
      invoke: (client, input) => client.investorGrades(input),
    },
    options,
  );
}

export function createMarketIndicatorTool(options: ClientOptions = {}): McpTool<typeof MarketIndicatorInput> {
  return defineTool(
    {
      name: "market_indicator",
      description: "Return the aggregate market indicator over a date range.",
      method: "GET",
      path: "/v1/market-indicator",
      operationId: "marketIndicator",
      inputSchema: MarketIndicatorInput,
      invoke: (client, input) => client.marketIndicator(input),
    },
    options,
  );
}

export function createPriceTool(options: ClientOptions = {}): McpTool<typeof PriceInput> {
  return defineTool(
    {
      name: "price",
      description: "Fetch historical and current price data for the requested tokens.",
      method: "GET",
      path: "/v1/price",
      operationId: "price",
      inputSchema: PriceInput,
      invoke: (client, input) => client.price(input),
    },
    options,
  );
}

export function createPricePredictionTool(options: ClientOptions = {}): McpTool<typeof PricePredictionInput> {
  return defineTool(
    {
      name: "price_prediction",
      description: "Fetch the predicted price for the requested tokens on a given date.",
      method: "GET",
      path: "/v1/price-prediction",
      operationId: "pricePrediction",
      inputSchema: PricePredictionInput,
      invoke: (client, input) => client.pricePrediction(input),
    },
    options,
  );
}

export function createQuantmetricsTier1Tool(options: ClientOptions = {}): McpTool<typeof QuantmetricsTier1Input> {
  return defineTool(
    {
      name: "quantmetrics_tier_1",
      description: "Return tier 1 quantitative metrics for the requested tokens.",
      method: "GET",
      path: "/v1/quantmetrics-tier-1",
      operationId: "quantmetricsTier1",
      inputSchema: QuantmetricsTier1Input,
      invoke: (client, input) => client.quantmetricsTier1(input),
    },
    options,
  );
}

export function createQuantmetricsTier2Tool(options: ClientOptions = {}): McpTool<typeof QuantmetricsTier2Input> {
  return defineTool(
    {
      name: "quantmetrics_tier_2",
      description: "Return tier 2 quantitative metrics for the requested tokens.",
      method: "GET",
      path: "/v1/quantmetrics-tier-2",
      operationId: "quantmetricsTier2",
      inputSchema: QuantmetricsTier2Input,
      invoke: (client, input) => client.quantmetricsTier2(input),
    },
    options,
  );
}

export function createResistanceSupportTool(
  options: ClientOptions = {},
): McpTool<typeof ResistanceSupportInput> {
  return defineTool(
    {
      name: "resistance_support",
      description: "Return resistance and support price levels for the requested tokens.",
      method: "GET",
      path: "/v1/resistance-support",
      operationId: "resistanceSupport",
      inputSchema: ResistanceSupportInput,
      invoke: (client, input) => client.resistanceSupport(input),
    },
    options,
  );
}

export function createScenarioAnalysisTool(
  options: ClientOptions = {},
): McpTool<typeof ScenarioAnalysisInput> {
  return defineTool(
    {
      name: "scenario_analysis",
      description: "Run a scenario analysis for the requested tokens.",
      method: "GET",
      path: "/v1/scenario-analysis",
      operationId: "scenarioAnalysis",
      inputSchema: ScenarioAnalysisInput,
      invoke: (client, input) => client.scenarioAnalysis(input),
    },
    options,
  );
}

export function createSentimentsTool(options: ClientOptions = {}): McpTool<typeof SentimentsInput> {
  return defineTool(
    {
      name: "sentiments",
      description: "Return social and market sentiment scores for the requested tokens.",
      method: "GET",
      path: "/v1/sentiments",
      operationId: "sentiments",
      inputSchema: SentimentsInput,
      invoke: (client, input) => client.sentiments(input),
    },
    options,
  );
}

export function createTokensTool(options: ClientOptions = {}): McpTool<typeof TokensInput> {
  return defineTool(
    {
      name: "tokens",
      description: "Look up tokens by id, name or symbol.",
      method: "GET",
      path: "/v1/tokens",
      operationId: "tokens",
      inputSchema: TokensInput,
      invoke: (client, input) => client.tokens(input),
    },
    options,
  );
}

export function createTraderGradesTool(options: ClientOptions = {}): McpTool<typeof TraderGradesInput> {
  return defineTool(
    {
      name: "trader_grades",
      description: "Return trader grades for the requested tokens over a date range.",
      method: "GET",
      path: "/v1/trader-grades",
      operationId: "traderGrades",
      inputSchema: TraderGradesInput,
      invoke: (client, input) => client.traderGrades(input),
    },
    options,
  );
}

export function createTradingIndicatorTool(
  options: ClientOptions = {},
): McpTool<typeof TradingIndicatorInput> {
  return defineTool(
    {
      name: "trading_indicator",
      description: "Return the trading indicator for the requested tokens.",
      method: "GET",
      path: "/v1/trading-indicator",
      operationId: "tradingIndicator",
      inputSchema: TradingIndicatorInput,
      invoke: (client, input) => client.tradingIndicator(input),
    },
    options,
  );
}

export const MCP_TOOLS = [
  createCorrelationTool(),
  createIndicesTool(),
  createInvestorGradesTool(),
  createMarketIndicatorTool(),
  createPriceTool(),
  createPricePredictionTool(),
  createQuantmetricsTier1Tool(),
  createQuantmetricsTier2Tool(),
  createResistanceSupportTool(),
  createScenarioAnalysisTool(),
  createSentimentsTool(),
  createTokensTool(),
  createTraderGradesTool(),
  createTradingIndicatorTool(),
] as const;

export type AnyMcpTool = (typeof MCP_TOOLS)[number];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
