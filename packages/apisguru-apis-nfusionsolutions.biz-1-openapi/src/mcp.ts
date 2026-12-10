import { z } from "zod";
import {
  ApiError,
  NfusionClient,
  type ClientOptions,
  type IntervalCollectionResponse,
  type RateResponse,
  type SummaryResponse,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the market data API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nfusionsolutions.biz-1-openapi";
const SERVER_VERSION = "1";

const format = z
  .enum(["json", "xml"])
  .optional()
  .describe("Override content negotiation: json or xml (default json).");

const unitOfMeasure = z
  .enum(["mg", "g", "kg", "gr", "oz", "toz", "ct", "dwt"])
  .optional()
  .describe("Unit of measure, defaults to troy ounces: mg, g, kg, gr, oz, toz, ct, dwt.");

const pairs = z
  .string()
  .min(1)
  .max(1024)
  .describe("Comma separated list of pairs, for example USD/CAD,USD/EUR,USD/AUD.");

const metals = z
  .string()
  .min(1)
  .max(1024)
  .describe("Comma separated list of metals, for example gold,silver,platinum.");

const currency = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Comma separated list of conversion currencies, defaults to USD.");

const start = z.string().min(1).describe("Start date of the period, format yyyy-mm-dd.");

const end = z
  .string()
  .optional()
  .describe("End date of the period, format yyyy-mm-dd. Defaults to the current date.");

const interval = z
  .string()
  .optional()
  .describe(
    "Aggregation interval: optional integer followed by y, m, w, d, h or mi (for example 6m or 1d)."
  );

const historicalFx = z
  .boolean()
  .optional()
  .describe("Use historical currency rates when true, current rates when false. Defaults to true.");

const years = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Number of years of history to return. Defaults to 10.");

const formatOnly = z.object({ format }).strict();

const historySchema = z
  .object({ pairs, start, end, interval, format })
  .strict()
  .describe("Parameters of the currency history endpoint.");

const metalsHistorySchema = z
  .object({ metals, start, end, interval, historicalfx: historicalFx, currency, unitofmeasure: unitOfMeasure, format })
  .strict()
  .describe("Parameters of the metals history endpoints.");

const metalsSummarySchema = z
  .object({ metals, currency, unitofmeasure: unitOfMeasure, format })
  .strict()
  .describe("Parameters of the metals summary endpoints.");

const pairsSchema = z.object({ pairs, format }).strict();

const ratioSchema = z
  .object({
    pairs: z
      .string()
      .min(1)
      .max(1024)
      .describe("Comma separated list of metal pairs, for example gold/silver,gold/platinum."),
    format,
  })
  .strict();

const annualSchema = z
  .object({ metals, currency, unitofmeasure: unitOfMeasure, format, years })
  .strict()
  .describe("Parameters of the annual performance endpoint.");

type Parsed<S extends z.ZodTypeAny> = z.infer<S>;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<S extends z.ZodTypeAny, Out>(
  schema: S,
  input: unknown,
  execute: (parsed: Parsed<S>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: Parsed<S>;
  try {
    parsed = schema.parse(input) as Parsed<S>;
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NfusionClient): readonly McpTool[] {
  return [
    {
      name: "currencies_history",
      description:
        "Get historical OHLC prices for requested currency pairs from GET /api/v1/Currencies/history.",
      method: "GET",
      path: "/api/v1/Currencies/history",
      operationId: "Currencies_History_GET",
      inputSchema: historySchema,
      handler: (input) =>
        run(historySchema, input, async (parsed): Promise<readonly IntervalCollectionResponse[]> =>
          client.currenciesHistory(parsed)
        ),
    },
    {
      name: "currencies_history_supported",
      description:
        "List currency pairs supported by the history endpoint from GET /api/v1/Currencies/history/supported.",
      method: "GET",
      path: "/api/v1/Currencies/history/supported",
      operationId: "Currencies_SupportedCurrencies_History_GET",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<readonly string[]> =>
          client.currenciesHistorySupported(parsed)
        ),
    },
    {
      name: "currencies_rate",
      description:
        "Get the latest mid rate for requested currency pairs from GET /api/v1/Currencies/rate.",
      method: "GET",
      path: "/api/v1/Currencies/rate",
      operationId: "Currencies_Rate_GET",
      inputSchema: pairsSchema,
      handler: (input) =>
        run(pairsSchema, input, async (parsed): Promise<readonly RateResponse[]> =>
          client.currenciesRate(parsed)
        ),
    },
    {
      name: "currencies_rate_supported",
      description:
        "List currencies supported by the rate endpoint from GET /api/v1/Currencies/rate/supported.",
      method: "GET",
      path: "/api/v1/Currencies/rate/supported",
      operationId: "Currencies_SupportedCurrencies_Rate_GET",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<readonly string[]> =>
          client.currenciesRateSupported(parsed)
        ),
    },
    {
      name: "currencies_summary",
      description:
        "Get the latest summary for requested currency pairs from GET /api/v1/Currencies/summary.",
      method: "GET",
      path: "/api/v1/Currencies/summary",
      operationId: "Currencies_Summary_GET",
      inputSchema: pairsSchema,
      handler: (input) =>
        run(pairsSchema, input, async (parsed): Promise<readonly SummaryResponse[]> =>
          client.currenciesSummary(parsed)
        ),
    },
    {
      name: "currencies_summary_supported",
      description:
        "List currency pairs supported by the summary endpoint from GET /api/v1/Currencies/summary/supported.",
      method: "GET",
      path: "/api/v1/Currencies/summary/supported",
      operationId: "Currencies_SupportedCurrencies_Summary_GET",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<readonly string[]> =>
          client.currenciesSummarySupported(parsed)
        ),
    },
    {
      name: "metals_benchmark_history",
      description:
        "Get historical benchmark prices for requested metals from GET /api/v1/Metals/benchmark/history.",
      method: "GET",
      path: "/api/v1/Metals/benchmark/history",
      operationId: "Metals_BenchmarkHistory_GET",
      inputSchema: metalsHistorySchema,
      handler: (input) =>
        run(
          metalsHistorySchema,
          input,
          async (parsed): Promise<readonly IntervalCollectionResponse[]> =>
            client.metalsBenchmarkHistory(parsed)
        ),
    },
    {
      name: "metals_benchmark_summary",
      description:
        "Get the latest benchmark prices for requested metals from GET /api/v1/Metals/benchmark/summary.",
      method: "GET",
      path: "/api/v1/Metals/benchmark/summary",
      operationId: "Metals_BenchmarkSummary_GET",
      inputSchema: metalsSummarySchema,
      handler: (input) =>
        run(metalsSummarySchema, input, async (parsed): Promise<readonly SummaryResponse[]> =>
          client.metalsBenchmarkSummary(parsed)
        ),
    },
    {
      name: "metals_benchmark_supported",
      description:
        "List symbols supported by the benchmark endpoints from GET /api/v1/Metals/benchmark/supported.",
      method: "GET",
      path: "/api/v1/Metals/benchmark/supported",
      operationId: "Metals_BenchmarkSupportedMetals_GET",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<readonly string[]> =>
          client.metalsBenchmarkSupported(parsed)
        ),
    },
    {
      name: "metals_spot_history",
      description:
        "Get historical spot prices for requested metals from GET /api/v1/Metals/spot/history.",
      method: "GET",
      path: "/api/v1/Metals/spot/history",
      operationId: "Metals_SpotHistory_GET",
      inputSchema: metalsHistorySchema,
      handler: (input) =>
        run(
          metalsHistorySchema,
          input,
          async (parsed): Promise<readonly IntervalCollectionResponse[]> =>
            client.metalsSpotHistory(parsed)
        ),
    },
    {
      name: "metals_spot_performance",
      description:
        "Get historical performance for requested metals from GET /api/v1/Metals/spot/performance.",
      method: "GET",
      path: "/api/v1/Metals/spot/performance",
      operationId: "Metals_SpotHistoricalPerformance_GET",
      inputSchema: metalsSummarySchema,
      handler: (input) =>
        run(
          metalsSummarySchema,
          input,
          async (parsed): Promise<readonly IntervalCollectionResponse[]> =>
            client.metalsSpotPerformance(parsed)
        ),
    },
    {
      name: "metals_spot_performance_annual",
      description:
        "Get annual historical performance for requested metals from GET /api/v1/Metals/spot/performance/annual.",
      method: "GET",
      path: "/api/v1/Metals/spot/performance/annual",
      operationId: "Metals_SpotAnnualHistoricalPerformance_GET",
      inputSchema: annualSchema,
      handler: (input) =>
        run(
          annualSchema,
          input,
          async (parsed): Promise<readonly IntervalCollectionResponse[]> =>
            client.metalsSpotPerformanceAnnual(parsed)
        ),
    },
    {
      name: "metals_spot_ratio_history",
      description:
        "Get historical spot ratio prices for requested metals from GET /api/v1/Metals/spot/ratio/history.",
      method: "GET",
      path: "/api/v1/Metals/spot/ratio/history",
      operationId: "Metals_SpotRatioHistory_GET",
      inputSchema: historySchema,
      handler: (input) =>
        run(historySchema, input, async (parsed): Promise<readonly IntervalCollectionResponse[]> =>
          client.metalsSpotRatioHistory(parsed)
        ),
    },
    {
      name: "metals_spot_ratio_summary",
      description:
        "Get the latest spot summary for requested metal ratios from GET /api/v1/Metals/spot/ratio/summary.",
      method: "GET",
      path: "/api/v1/Metals/spot/ratio/summary",
      operationId: "Metals_SpotRatioSummary_GET",
      inputSchema: ratioSchema,
      handler: (input) =>
        run(ratioSchema, input, async (parsed): Promise<readonly SummaryResponse[]> =>
          client.metalsSpotRatioSummary(parsed)
        ),
    },
    {
      name: "metals_spot_summary",
      description:
        "Get the latest spot summary for requested metals from GET /api/v1/Metals/spot/summary.",
      method: "GET",
      path: "/api/v1/Metals/spot/summary",
      operationId: "Metals_SpotSummary_GET",
      inputSchema: metalsSummarySchema,
      handler: (input) =>
        run(metalsSummarySchema, input, async (parsed): Promise<readonly SummaryResponse[]> =>
          client.metalsSpotSummary(parsed)
        ),
    },
    {
      name: "metals_spot_supported",
      description:
        "List symbols supported by the spot endpoints from GET /api/v1/Metals/spot/supported.",
      method: "GET",
      path: "/api/v1/Metals/spot/supported",
      operationId: "Metals_SpotSupportedMetals_GET",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<readonly string[]> =>
          client.metalsSpotSupported(parsed)
        ),
    },
    {
      name: "metals_supported_currency",
      description:
        "List currencies supported by the metals endpoints for conversion from GET /api/v1/Metals/supported/currency.",
      method: "GET",
      path: "/api/v1/Metals/supported/currency",
      operationId: "Metals_SupportedCurrencies_Metals_GET",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<readonly string[]> =>
          client.metalsSupportedCurrency(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NfusionClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NfusionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NfusionClient());

export type { ClientOptions };
