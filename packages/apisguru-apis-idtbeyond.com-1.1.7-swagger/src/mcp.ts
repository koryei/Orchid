import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonValue,
  type LocalValueParams,
  type NumberValidationParams,
  type TopupReversalRequest,
  type TopupRequest,
  type TopupsReportRequest,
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

/** Semantic MCP server exposing every operation of the iDT Beyond IATU API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-idtbeyond.com-1.1.7-swagger";
const SERVER_VERSION = "1.1.7";

const credentialsSchema = {
  appId: z
    .string()
    .min(1)
    .optional()
    .describe("Application ID overriding the client credential (header x-idt-beyond-app-id)"),
  appKey: z
    .string()
    .min(1)
    .optional()
    .describe("Application key overriding the client credential (header x-idt-beyond-app-key)"),
};

const emptySchema = z.object(credentialsSchema).strict();

const dateRangeSchema = z
  .object({
    dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Beginning date, YYYY-MM-DD (America/New_York)"),
    dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Ending date, YYYY-MM-DD (America/New_York)"),
    ...credentialsSchema,
  })
  .strict();

const numberValidationSchema = z
  .object({
    countryCode: z.string().min(1).describe("2-digit ISO 3166 country code, e.g. BR"),
    mobileNumber: z.string().min(1).describe("Mobile number to validate, e.g. 5521983115555"),
    ...credentialsSchema,
  })
  .strict();

const localValueSchema = z
  .object({
    countryCode: z.string().min(1).describe("2-digit ISO 3166 country code, e.g. GT"),
    carrierCode: z.string().min(1).describe("Mobile carrier name, e.g. Claro"),
    amount: z.number().int().nonnegative().describe("Amount in cents of the product, e.g. 500 for $5.00"),
    currencyCode: z.string().min(1).describe("ISO 4217 currency code, e.g. USD"),
    ...credentialsSchema,
  })
  .strict();

const topupSchema = z
  .object({
    amount: z.number().int().positive().optional().describe("Amount in cents, e.g. 500 for $5.00"),
    carrierCode: z.string().min(1).optional().describe("Mobile carrier name, e.g. Claro"),
    clientTransactionId: z.string().min(1).optional().describe("UNIQUE 15 char tracking ID"),
    countryCode: z.string().min(1).optional().describe("2-digit ISO 3166 country code, e.g. GT"),
    mobileNumber: z.string().min(1).optional().describe("Mobile number to topup"),
    plan: z.string().min(1).optional().describe("Application plan: Sandbox or Production"),
    productCode: z.string().min(1).optional().describe("Optional product discriminator"),
    terminalId: z.string().min(1).optional().describe("Terminal used to perform the topup"),
    ...credentialsSchema,
  })
  .strict();

const topupsReportSchema = z
  .object({
    clientTransactionId: z.string().min(1).optional().describe("UNIQUE 15 char tracking ID"),
    dateFrom: z.string().min(1).optional().describe("Beginning date, YYYY-MM-DD"),
    dateTo: z.string().min(1).optional().describe("Ending date, YYYY-MM-DD"),
    toServiceNumber: z.string().min(1).optional().describe("IDT service number returned by a topup"),
    typeOfReport: z
      .string()
      .min(1)
      .optional()
      .describe("Query type: client_transaction_id or to_service_number"),
    ...credentialsSchema,
  })
  .strict();

const reversalSchema = z
  .object({
    clientTransactionId: z.string().min(1).optional().describe("UNIQUE 15 char tracking ID"),
    toServiceNumber: z.string().min(1).optional().describe("IDT transaction number of a successful topup"),
    ...credentialsSchema,
  })
  .strict();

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

interface Credentials {
  readonly appId?: string;
  readonly appKey?: string;
}

function callOptions(credentials: Credentials): { appId?: string; appKey?: string } {
  return { appId: credentials.appId, appKey: credentials.appKey };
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
      name: "get_balance",
      description: "Returns the account balance JSON from GET /iatu/balance.",
      method: "GET",
      path: "/iatu/balance",
      operationId: "getBalance",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed: Credentials): Promise<JsonValue> =>
          client.getBalance(callOptions(parsed))
        ),
    },
    {
      name: "get_charges_report",
      description: "Returns charges by date range as JSON from GET /iatu/charges/reports/all.",
      method: "GET",
      path: "/iatu/charges/reports/all",
      operationId: "getChargesReport",
      inputSchema: dateRangeSchema,
      handler: (input) =>
        run(dateRangeSchema, input, async (parsed): Promise<JsonValue> =>
          client.getChargesReport({ dateFrom: parsed.dateFrom, dateTo: parsed.dateTo }, callOptions(parsed))
        ),
    },
    {
      name: "get_charges_report_csv",
      description: "Returns charges by date range as CSV from GET /iatu/charges/reports/all.csv.",
      method: "GET",
      path: "/iatu/charges/reports/all.csv",
      operationId: "getChargesReportCsv",
      inputSchema: dateRangeSchema,
      handler: (input) =>
        run(dateRangeSchema, input, async (parsed): Promise<string> =>
          client.getChargesReportCsv({ dateFrom: parsed.dateFrom, dateTo: parsed.dateTo }, callOptions(parsed))
        ),
    },
    {
      name: "validate_mobile_number",
      description: "Checks whether a phone number is valid for a country via GET /iatu/number-validator.",
      method: "GET",
      path: "/iatu/number-validator",
      operationId: "validateMobileNumber",
      inputSchema: numberValidationSchema,
      handler: (input) =>
        run(numberValidationSchema, input, async (parsed): Promise<JsonValue> => {
          const params: NumberValidationParams = {
            countryCode: parsed.countryCode,
            mobileNumber: parsed.mobileNumber,
          };
          return client.validateMobileNumber(params, callOptions(parsed));
        }),
    },
    {
      name: "get_promotions",
      description: "Returns the current promotions JSON from GET /iatu/products/promotions.",
      method: "GET",
      path: "/iatu/products/promotions",
      operationId: "getPromotions",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed: Credentials): Promise<JsonValue> =>
          client.getPromotions(callOptions(parsed))
        ),
    },
    {
      name: "get_product_report",
      description: "Lists products, ranges and commission percentages as JSON from GET /iatu/products/reports/all.",
      method: "GET",
      path: "/iatu/products/reports/all",
      operationId: "getProductReport",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed: Credentials): Promise<JsonValue> =>
          client.getProductReport(callOptions(parsed))
        ),
    },
    {
      name: "get_product_report_csv",
      description: "Lists products, ranges and commission percentages as CSV from GET /iatu/products/reports/all.csv.",
      method: "GET",
      path: "/iatu/products/reports/all.csv",
      operationId: "getProductReportCsv",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed: Credentials): Promise<string> =>
          client.getProductReportCsv(callOptions(parsed))
        ),
    },
    {
      name: "get_local_value",
      description: "Estimates the local value of a product via GET /iatu/products/reports/local-value.",
      method: "GET",
      path: "/iatu/products/reports/local-value",
      operationId: "getLocalValue",
      inputSchema: localValueSchema,
      handler: (input) =>
        run(localValueSchema, input, async (parsed): Promise<JsonValue> => {
          const params: LocalValueParams = {
            countryCode: parsed.countryCode,
            carrierCode: parsed.carrierCode,
            amount: parsed.amount,
            currencyCode: parsed.currencyCode,
          };
          return client.getLocalValue(params, callOptions(parsed));
        }),
    },
    {
      name: "create_topup",
      description: "Submits an IATU topup transaction via POST /iatu/topups.",
      method: "POST",
      path: "/iatu/topups",
      operationId: "createTopup",
      inputSchema: topupSchema,
      handler: (input) =>
        run(topupSchema, input, async (parsed): Promise<JsonValue> => {
          const body: TopupRequest = {
            amount: parsed.amount,
            carrierCode: parsed.carrierCode,
            clientTransactionId: parsed.clientTransactionId,
            countryCode: parsed.countryCode,
            mobileNumber: parsed.mobileNumber,
            plan: parsed.plan,
            productCode: parsed.productCode,
            terminalId: parsed.terminalId,
          };
          return client.createTopup(body, callOptions(parsed));
        }),
    },
    {
      name: "search_topups",
      description: "Searches topup transactions by date, transaction ID or service number via POST /iatu/topups/reports.",
      method: "POST",
      path: "/iatu/topups/reports",
      operationId: "searchTopups",
      inputSchema: topupsReportSchema,
      handler: (input) =>
        run(topupsReportSchema, input, async (parsed): Promise<JsonValue> => {
          const body: TopupsReportRequest = {
            clientTransactionId: parsed.clientTransactionId,
            dateFrom: parsed.dateFrom,
            dateTo: parsed.dateTo,
            toServiceNumber: parsed.toServiceNumber,
            typeOfReport: parsed.typeOfReport,
          };
          return client.searchTopups(body, callOptions(parsed));
        }),
    },
    {
      name: "get_topups_report",
      description: "Returns topups by date range as JSON from GET /iatu/topups/reports/all.",
      method: "GET",
      path: "/iatu/topups/reports/all",
      operationId: "getTopupsReport",
      inputSchema: dateRangeSchema,
      handler: (input) =>
        run(dateRangeSchema, input, async (parsed): Promise<JsonValue> =>
          client.getTopupsReport({ dateFrom: parsed.dateFrom, dateTo: parsed.dateTo }, callOptions(parsed))
        ),
    },
    {
      name: "get_topups_report_csv",
      description: "Returns topups by date range as CSV from GET /iatu/topups/reports/all.csv.",
      method: "GET",
      path: "/iatu/topups/reports/all.csv",
      operationId: "getTopupsReportCsv",
      inputSchema: dateRangeSchema,
      handler: (input) =>
        run(dateRangeSchema, input, async (parsed): Promise<string> =>
          client.getTopupsReportCsv({ dateFrom: parsed.dateFrom, dateTo: parsed.dateTo }, callOptions(parsed))
        ),
    },
    {
      name: "get_topups_totals",
      description: "Summarises account topups by date range via GET /iatu/topups/reports/totals.",
      method: "GET",
      path: "/iatu/topups/reports/totals",
      operationId: "getTopupsTotals",
      inputSchema: dateRangeSchema,
      handler: (input) =>
        run(dateRangeSchema, input, async (parsed): Promise<JsonValue> =>
          client.getTopupsTotals({ dateFrom: parsed.dateFrom, dateTo: parsed.dateTo }, callOptions(parsed))
        ),
    },
    {
      name: "reverse_topup",
      description: "Requests a reversal of a non-redeemed topup via POST /iatu/topups/reverse.",
      method: "POST",
      path: "/iatu/topups/reverse",
      operationId: "reverseTopup",
      inputSchema: reversalSchema,
      handler: (input) =>
        run(reversalSchema, input, async (parsed): Promise<JsonValue> => {
          const body: TopupReversalRequest = {
            clientTransactionId: parsed.clientTransactionId,
            toServiceNumber: parsed.toServiceNumber,
          };
          return client.reverseTopup(body, callOptions(parsed));
        }),
    },
    {
      name: "get_status",
      description: "Returns the API status JSON from GET /status.",
      method: "GET",
      path: "/status",
      operationId: "getStatus",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed: Credentials): Promise<JsonValue> =>
          client.getStatus(callOptions(parsed))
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
