import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ConvertResult,
  type CurrencyCatalog,
  type HistoryResult,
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

/** Semantic MCP server exposing every operation of the Sonar Trading API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sonar.trading-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const currencyCode = z
  .string()
  .min(3)
  .max(10)
  .regex(/^[A-Za-z0-9]+$/, "currency code must be alphanumeric")
  .describe("ISO currency or crypto ticker, e.g. EUR or BTC");

const targetList = z
  .string()
  .min(3)
  .max(500)
  .regex(/^[A-Za-z0-9,]+$/, "comma separated currency codes")
  .describe("Comma separated list of target currency codes, e.g. USD,GBP");

const amount = z
  .string()
  .regex(/^\d+(?:\.\d+)?$/, "amount must be a non-negative decimal")
  .optional()
  .describe("Amount to convert; the API assumes 1 when omitted");

const decimalPlaces = z
  .string()
  .regex(/^\d{1,2}$/, "decimal places must be an integer between 0 and 20")
  .optional()
  .describe("Number of decimal places in the output");

const language = z
  .string()
  .min(2)
  .max(8)
  .regex(/^[A-Za-z-]+$/, "language must be a code such as EN")
  .optional()
  .describe("Language for currency names; the API currently supports EN");

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD")
  .describe("UTC date in the form YYYY-MM-DD; data available from 2018-06-19");

const convertInputSchema = z
  .object({
    from: currencyCode,
    to: targetList,
    amount,
    decimalPlaces,
  })
  .strict();

const catalogInputSchema = z.object({ language }).strict();

const historyInputSchema = z
  .object({
    from: currencyCode,
    to: targetList,
    date: isoDate,
    amount,
    decimalPlaces,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return {
      content: [{ type: "text", text: `${error.status}: ${error.message}` }],
      isError: true,
    };
  }
  if (error instanceof z.ZodError) {
    const details = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Validation failed: ${details.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "convert_currency",
      description:
        "Convert an amount from one currency into a comma separated list of target currencies, with optional decimal precision (GET /convert).",
      method: "GET",
      path: "/convert",
      operationId: "convertCurrency",
      inputSchema: convertInputSchema,
      handler: (input) =>
        run(convertInputSchema, input, async (parsed): Promise<ConvertResult> =>
          client.convertCurrency({
            from: parsed.from,
            to: parsed.to,
            amount: parsed.amount,
            decimalPlaces: parsed.decimalPlaces,
          })
        ),
    },
    {
      name: "list_country_currencies",
      description:
        "List every country currency supported by the service, optionally localised (GET /country/currencies).",
      method: "GET",
      path: "/country/currencies",
      operationId: "listCountryCurrencies",
      inputSchema: catalogInputSchema,
      handler: (input) =>
        run(catalogInputSchema, input, async (parsed): Promise<CurrencyCatalog> =>
          client.listCountryCurrencies({ language: parsed.language })
        ),
    },
    {
      name: "list_digital_currencies",
      description:
        "List every digital (crypto) currency supported by the service, optionally localised (GET /digital/currencies).",
      method: "GET",
      path: "/digital/currencies",
      operationId: "listDigitalCurrencies",
      inputSchema: catalogInputSchema,
      handler: (input) =>
        run(catalogInputSchema, input, async (parsed): Promise<CurrencyCatalog> =>
          client.listDigitalCurrencies({ language: parsed.language })
        ),
    },
    {
      name: "currency_history",
      description:
        "Return the historic exchange rate between currencies for a given UTC date, with optional amount and decimal precision (GET /history).",
      method: "GET",
      path: "/history",
      operationId: "getHistory",
      inputSchema: historyInputSchema,
      handler: (input) =>
        run(historyInputSchema, input, async (parsed): Promise<HistoryResult> =>
          client.getHistory({
            from: parsed.from,
            to: parsed.to,
            date: parsed.date,
            amount: parsed.amount,
            decimalPlaces: parsed.decimalPlaces,
          })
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
