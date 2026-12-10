import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ConversionRateResponse,
  type SettlementCurrencyResponse,
  type SettlementRateIssuedResponse,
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

/** Semantic MCP server exposing every operation of the currency conversion API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-currencyconversioncalculator-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected an ISO date such as 2019-09-30");

const conversionRateSchema = z
  .object({
    fxDate: isoDate.describe("Date of the requested FX rates, e.g. 2019-09-30"),
    transCurr: z
      .string()
      .min(1)
      .max(3)
      .describe("Currency of the transaction as an alpha code, e.g. ALL"),
    crdhldBillCurr: z
      .string()
      .min(1)
      .max(3)
      .describe("Cardholder billing currency as an alpha code, e.g. DZD"),
    bankFee: z
      .number()
      .finite()
      .nonnegative()
      .optional()
      .describe("Additional fees imposed by the bank"),
    transAmt: z.number().finite().describe("Amount in the transaction currency"),
  })
  .strict();

const rateIssuedSchema = z
  .object({
    date: isoDate.optional().describe("The date by which the rate would have been issued"),
  })
  .strict();

const settlementCurrenciesSchema = z.object({}).strict();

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
      name: "get_conversion_rate",
      description:
        "Get the currency conversion rate and cardholder billing amount for a transaction from GET /conversion-rate.",
      method: "GET",
      path: "/conversion-rate",
      operationId: "getConversionDetailUsingGET",
      inputSchema: conversionRateSchema,
      handler: (input) =>
        run(
          conversionRateSchema,
          input,
          async (parsed): Promise<ConversionRateResponse> =>
            client.getConversionRate({
              fxDate: parsed.fxDate,
              transCurr: parsed.transCurr,
              crdhldBillCurr: parsed.crdhldBillCurr,
              bankFee: parsed.bankFee,
              transAmt: parsed.transAmt,
            })
        ),
    },
    {
      name: "is_rate_issued",
      description:
        "Determine whether the settlement rate has been issued for a date from GET /conversion-rate-issued.",
      method: "GET",
      path: "/conversion-rate-issued",
      operationId: "isRateIssuedUsingGET",
      inputSchema: rateIssuedSchema,
      handler: (input) =>
        run(
          rateIssuedSchema,
          input,
          async (parsed): Promise<SettlementRateIssuedResponse> =>
            client.isRateIssued({ date: parsed.date })
        ),
    },
    {
      name: "get_settlement_currencies",
      description:
        "List every supported settlement currency with its alpha code and name from GET /settlement-currencies.",
      method: "GET",
      path: "/settlement-currencies",
      operationId: "getCurrencyRateDataUsingGET",
      inputSchema: settlementCurrenciesSchema,
      handler: (input) =>
        run(
          settlementCurrenciesSchema,
          input,
          async (): Promise<SettlementCurrencyResponse> => client.getSettlementCurrencies()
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
