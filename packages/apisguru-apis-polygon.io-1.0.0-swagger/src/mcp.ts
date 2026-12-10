import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Aggregate,
  type ClientOptions,
  type Company,
  type Forex,
  type LastForexQuoteEnvelope,
  type LastForexTradeEnvelope,
  type LastQuoteEnvelope,
  type LastTradeEnvelope,
  type Quote,
  type TickEnvelope,
  type Trade,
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

/** Semantic MCP server exposing every operation of the Polygon.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-polygon.io-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a YYYY-MM-DD date")
  .describe("Date of the historic ticks to retrieve, formatted YYYY-MM-DD");
const symbolSchema = z.string().min(1).describe("Ticker symbol, e.g. AAPL");
const currencySchema = z.string().min(3).max(3).describe("Three letter currency code, e.g. USD");
const offsetSchema = z
  .number()
  .int()
  .optional()
  .describe("Timestamp offset used for pagination");
const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(10000)
  .optional()
  .describe("Maximum response size, at most 10000 (API default 100)");

const companiesSchema = z
  .object({
    sort: z
      .string()
      .min(1)
      .optional()
      .describe("Field to sort by; prefix with `-` for descending order, e.g. -marketcap"),
    perpage: z.number().int().min(1).optional().describe("How many items to be on each page"),
    page: z.number().int().min(1).optional().describe("Which page of results to return"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const historicAggSchema = z
  .object({
    size: z.enum(["second", "minute"]).describe("Size of the aggregation: second or minute"),
    symbol: symbolSchema,
    date: dateSchema,
    offset: offsetSchema,
    limit: limitSchema,
  })
  .strict();

const historicForexSchema = z
  .object({
    from: currencySchema.describe("From symbol of the currency pair"),
    to: currencySchema.describe("To symbol of the currency pair"),
    date: dateSchema,
    offset: offsetSchema,
    limit: limitSchema,
  })
  .strict();

const historicSymbolSchema = z
  .object({
    symbol: symbolSchema,
    date: dateSchema,
    offset: offsetSchema,
    limit: limitSchema,
  })
  .strict();

const pairSchema = z
  .object({
    from: currencySchema.describe("From symbol of the pair"),
    to: currencySchema.describe("To symbol of the pair"),
  })
  .strict();

const stockSchema = z.object({ symbol: symbolSchema }).strict();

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_companies",
      description:
        "List the traded companies that Polygon.io streams, with optional sorting and pagination (GET /v1/companies).",
      method: "GET",
      path: "/v1/companies",
      operationId: "get_companies",
      inputSchema: companiesSchema,
      handler: (input) =>
        run(companiesSchema, input, async (parsed): Promise<Company[]> =>
          client.getCompanies({ sort: parsed.sort, perpage: parsed.perpage, page: parsed.page })
        ),
    },
    {
      name: "get_currencies",
      description: "List the currencies that Polygon.io streams (GET /v1/currencies).",
      method: "GET",
      path: "/v1/currencies",
      operationId: "get_currencies",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string[]> => client.getCurrencies()),
    },
    {
      name: "get_historic_aggregates",
      description:
        "Get historic second or minute aggregations for a symbol on a given date (GET /v1/historic/agg/{size}/{symbol}/{date}).",
      method: "GET",
      path: "/v1/historic/agg/{size}/{symbol}/{date}",
      operationId: "get_historic_aggregates",
      inputSchema: historicAggSchema,
      handler: (input) =>
        run(historicAggSchema, input, async (parsed): Promise<TickEnvelope<Aggregate>> =>
          client.getHistoricAggregates({
            size: parsed.size,
            symbol: parsed.symbol,
            date: parsed.date,
            offset: parsed.offset,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "get_historic_forex_ticks",
      description:
        "Get historic ticks for a currency pair such as USD/JPY on a given date (GET /v1/historic/forex/{from}/{to}/{date}).",
      method: "GET",
      path: "/v1/historic/forex/{from}/{to}/{date}",
      operationId: "get_historic_forex_ticks",
      inputSchema: historicForexSchema,
      handler: (input) =>
        run(historicForexSchema, input, async (parsed): Promise<TickEnvelope<Forex>> =>
          client.getHistoricForexTicks({
            from: parsed.from,
            to: parsed.to,
            date: parsed.date,
            offset: parsed.offset,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "get_historic_quotes",
      description:
        "Get historic quotes for a symbol on a given date (GET /v1/historic/quotes/{symbol}/{date}).",
      method: "GET",
      path: "/v1/historic/quotes/{symbol}/{date}",
      operationId: "get_historic_quotes",
      inputSchema: historicSymbolSchema,
      handler: (input) =>
        run(historicSymbolSchema, input, async (parsed): Promise<TickEnvelope<Quote>> =>
          client.getHistoricQuotes({
            symbol: parsed.symbol,
            date: parsed.date,
            offset: parsed.offset,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "get_historic_trades",
      description:
        "Get historic trades for a symbol on a given date (GET /v1/historic/trades/{symbol}/{date}).",
      method: "GET",
      path: "/v1/historic/trades/{symbol}/{date}",
      operationId: "get_historic_trades",
      inputSchema: historicSymbolSchema,
      handler: (input) =>
        run(historicSymbolSchema, input, async (parsed): Promise<TickEnvelope<Trade>> =>
          client.getHistoricTrades({
            symbol: parsed.symbol,
            date: parsed.date,
            offset: parsed.offset,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "get_last_forex_trade",
      description:
        "Get the last trade tick for a currency pair (GET /v1/last/currencies/{from}/{to}).",
      method: "GET",
      path: "/v1/last/currencies/{from}/{to}",
      operationId: "get_last_forex_trade",
      inputSchema: pairSchema,
      handler: (input) =>
        run(pairSchema, input, async (parsed): Promise<LastForexTradeEnvelope> =>
          client.getLastForexTrade({ from: parsed.from, to: parsed.to })
        ),
    },
    {
      name: "get_last_trade",
      description: "Get the last trade for a given stock symbol (GET /v1/last/stocks/{symbol}).",
      method: "GET",
      path: "/v1/last/stocks/{symbol}",
      operationId: "get_last_trade",
      inputSchema: stockSchema,
      handler: (input) =>
        run(stockSchema, input, async (parsed): Promise<LastTradeEnvelope> =>
          client.getLastTrade({ symbol: parsed.symbol })
        ),
    },
    {
      name: "get_last_forex_quote",
      description:
        "Get the last quote tick for a currency pair (GET /v1/last_quote/currencies/{from}/{to}).",
      method: "GET",
      path: "/v1/last_quote/currencies/{from}/{to}",
      operationId: "get_last_forex_quote",
      inputSchema: pairSchema,
      handler: (input) =>
        run(pairSchema, input, async (parsed): Promise<LastForexQuoteEnvelope> =>
          client.getLastForexQuote({ from: parsed.from, to: parsed.to })
        ),
    },
    {
      name: "get_last_quote",
      description: "Get the last quote tick for a given stock symbol (GET /v1/last_quote/stocks/{symbol}).",
      method: "GET",
      path: "/v1/last_quote/stocks/{symbol}",
      operationId: "get_last_quote",
      inputSchema: stockSchema,
      handler: (input) =>
        run(stockSchema, input, async (parsed): Promise<LastQuoteEnvelope> =>
          client.getLastQuote({ symbol: parsed.symbol })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
