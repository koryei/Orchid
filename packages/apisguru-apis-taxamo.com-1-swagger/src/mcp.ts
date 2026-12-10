import { z } from "zod";
import { ApiError, TaxamoClient, type ClientOptions, type Query } from "./client";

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

/** Semantic MCP server exposing every operation of the Taxamo API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-taxamo.com-1-swagger";
const SERVER_VERSION = "0.0.1";

interface ParamSpec {
  readonly schema: z.ZodTypeAny;
  readonly description: string;
}

interface ToolConfig {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Readonly<Record<string, ParamSpec>>;
  readonly query?: Readonly<Record<string, ParamSpec>>;
  readonly hasBody?: boolean;
}

const str = (description: string, optional = true): ParamSpec => ({
  schema: optional ? z.string().min(1).optional().describe(description) : z.string().min(1).describe(description),
  description,
});

const num = (description: string, optional = true): ParamSpec => ({
  schema: optional ? z.number().optional().describe(description) : z.number().describe(description),
  description,
});

const int = (description: string, optional = true): ParamSpec => ({
  schema: optional ? z.number().int().optional().describe(description) : z.number().int().describe(description),
  description,
});

const bool = (description: string, optional = true): ParamSpec => ({
  schema: optional ? z.boolean().optional().describe(description) : z.boolean().describe(description),
  description,
});

const bodySchema = z.record(z.unknown()).describe("JSON request body matching the OpenAPI request schema");

const CONFIGS: readonly ToolConfig[] = [
  {
    name: "get_countries_dict",
    description: "Countries dictionary from GET /api/v1/dictionaries/countries.",
    operationId: "getCountriesDict",
    method: "GET",
    path: "/api/v1/dictionaries/countries",
    query: { tax_supported: bool("Should only countries with tax supported be listed?") },
  },
  {
    name: "get_currencies_dict",
    description: "Currencies dictionary from GET /api/v1/dictionaries/currencies.",
    operationId: "getCurrenciesDict",
    method: "GET",
    path: "/api/v1/dictionaries/currencies",
  },
  {
    name: "get_product_types_dict",
    description: "Product types dictionary from GET /api/v1/dictionaries/product_types.",
    operationId: "getProductTypesDict",
    method: "GET",
    path: "/api/v1/dictionaries/product_types",
  },
  {
    name: "locate_my_ip",
    description: "Locate the caller IP from GET /api/v1/geoip.",
    operationId: "locateMyIP",
    method: "GET",
    path: "/api/v1/geoip",
  },
  {
    name: "locate_given_ip",
    description: "Locate a provided IP address from GET /api/v1/geoip/{ip}.",
    operationId: "locateGivenIP",
    method: "GET",
    path: "/api/v1/geoip/{ip}",
    pathParams: { ip: str("IP address.", false) },
  },
  {
    name: "get_domestic_summary_report",
    description: "Calculate the domestic summary report from GET /api/v1/reports/domestic/summary.",
    operationId: "getDomesticSummaryReport",
    method: "GET",
    path: "/api/v1/reports/domestic/summary",
    query: {
      format: str("Output format. 'xml' and 'csv' values are accepted. Default format - json"),
      country_code: str("ISO 2-letter country code which will be used for determining which country is domestic.", false),
      currency_code: str("ISO 3-letter currency code, e.g. EUR or USD."),
      start_month: str("Period start month in yyyy-MM format.", false),
      end_month: str("Period end month in yyyy-MM format.", false),
      fx_date_type: str("Which date should be used for FX."),
    },
  },
  {
    name: "get_eu_vies_report",
    description: "Calculate the EU VIES report from GET /api/v1/reports/eu/vies.",
    operationId: "getEuViesReport",
    method: "GET",
    path: "/api/v1/reports/eu/vies",
    query: {
      period_length: str("Length of report period. 'month', 'quarter' and 'year' values are accepted."),
      lff_sequence_number: str("Sequence number used to generate report in Large Filer Format."),
      transformation: str("Which transformation should be applied."),
      currency_code: str("ISO 3-letter currency code, e.g. EUR or USD."),
      end_month: str("Period end month in yyyy-MM format.", false),
      tax_id: str("MOSS-assigned tax ID."),
      start_month: str("Period start month in yyyy-MM format.", false),
      eu_country_code: str("ISO 2-letter country code which will be used for determining which country is domestic.", false),
      fx_date_type: str("Which date should be used for FX."),
      format: str("Output format. 'xml', 'csv' and 'lff' (only for Ireland) values are accepted as well"),
    },
  },
  {
    name: "get_detailed_refunds",
    description: "Detailed refunds report from GET /api/v1/settlement/detailed_refunds.",
    operationId: "getDetailedRefunds",
    method: "GET",
    path: "/api/v1/settlement/detailed_refunds",
    query: {
      format: str("Output format. 'json' or 'csv'. Default value is 'json'"),
      country_codes: str("Comma separated list of 2-letter country codes"),
      date_from: str("Take only refunds issued at or after the date. Format: yyyy-MM-dd"),
      date_to: str("Take only refunds issued at or before the date. Format: yyyy-MM-dd"),
      limit: num("Limit (no more than 1000, defaults to 100)."),
      offset: num("Offset. Defaults to 0"),
    },
  },
  {
    name: "get_refunds",
    description: "Fetch refunds from GET /api/v1/settlement/refunds.",
    operationId: "getRefunds",
    method: "GET",
    path: "/api/v1/settlement/refunds",
    query: {
      format: str("Output format. 'csv' value is accepted as well"),
      moss_country_code: str("MOSS country code, used to determine currency."),
      tax_region: str("Tax region key, defaults to EU for backwards compatibility."),
      date_from: str("Take only refunds issued at or after the date. Format: yyyy-MM-dd", false),
    },
  },
  {
    name: "get_settlement_summary",
    description: "Fetch the settlement summary from GET /api/v1/settlement/summary/{quarter}.",
    operationId: "getSettlementSummary",
    method: "GET",
    path: "/api/v1/settlement/summary/{quarter}",
    pathParams: { quarter: str("Quarter in yyyy-MM format.", false) },
    query: {
      moss_country_code: str("MOSS country code, used to determine currency."),
      tax_region: str("Tax region key"),
      start_month: str("Period start month in yyyy-MM format."),
      end_month: str("Period end month in yyyy-MM format."),
    },
  },
  {
    name: "get_settlement",
    description: "Fetch settlement data from GET /api/v1/settlement/{quarter}.",
    operationId: "getSettlement",
    method: "GET",
    path: "/api/v1/settlement/{quarter}",
    pathParams: { quarter: str("Quarter in yyyy-MM format.", false) },
    query: {
      moss_tax_id: str("MOSS-assigned tax ID."),
      currency_code: str("ISO 3-letter currency code, e.g. EUR or USD."),
      end_month: str("Period end month in yyyy-MM format."),
      tax_id: str("MOSS-assigned tax ID."),
      refund_date_kind_override: str("Set to 'order_date' or 'refund_timestamp'."),
      start_month: str("Period start month in yyyy-MM format."),
      moss_country_code: str("MOSS country code, used to determine currency/region."),
      format: str("Output format. 'csv' value is accepted as well"),
      tax_country_code: str("Tax entity country code, used to determine currency/region."),
    },
  },
  {
    name: "get_settlement_stats_by_country",
    description: "Settlement statistics by country from GET /api/v1/stats/settlement/by_country.",
    operationId: "getSettlementStatsByCountry",
    method: "GET",
    path: "/api/v1/stats/settlement/by_country",
    query: {
      date_from: str("Date from in yyyy-MM format.", false),
      date_to: str("Date to in yyyy-MM format.", false),
    },
  },
  {
    name: "get_settlement_stats_by_taxation_type",
    description: "Settlement statistics by taxation type from GET /api/v1/stats/settlement/by_taxation_type.",
    operationId: "getSettlementStatsByTaxationType",
    method: "GET",
    path: "/api/v1/stats/settlement/by_taxation_type",
    query: {
      date_from: str("Date from in yyyy-MM format.", false),
      date_to: str("Date to in yyyy-MM format.", false),
    },
  },
  {
    name: "get_daily_settlement_stats",
    description: "Settlement statistics over time from GET /api/v1/stats/settlement/daily.",
    operationId: "getDailySettlementStats",
    method: "GET",
    path: "/api/v1/stats/settlement/daily",
    query: {
      interval: str("Interval type - day, week, month.", false),
      date_from: str("Date from in yyyy-MM format.", false),
      date_to: str("Date to in yyyy-MM format.", false),
    },
  },
  {
    name: "get_transactions_stats",
    description: "Transaction statistics from GET /api/v1/stats/transactions.",
    operationId: "getTransactionsStats",
    method: "GET",
    path: "/api/v1/stats/transactions",
    query: {
      date_from: str("Date from in yyyy-MM format.", false),
      date_to: str("Date to in yyyy-MM format.", false),
      interval: str("Interval. Accepted values are 'day', 'week' and 'month'."),
    },
  },
  {
    name: "get_transactions_stats_by_country",
    description: "Transaction statistics by country from GET /api/v1/stats/transactions/by_country.",
    operationId: "getTransactionsStatsByCountry",
    method: "GET",
    path: "/api/v1/stats/transactions/by_country",
    query: {
      global_currency_code: str("Global currency code to use for conversion."),
      date_from: str("Date from in yyyy-MM format.", false),
      date_to: str("Date to in yyyy-MM format.", false),
    },
  },
  {
    name: "calculate_simple_tax",
    description: "Calculate simple tax from GET /api/v1/tax/calculate.",
    operationId: "calculateSimpleTax",
    method: "GET",
    path: "/api/v1/tax/calculate",
    query: {
      product_type: str("Product type, according to dictionary /dictionaries/product_types."),
      invoice_address_city: str("Invoice address/postal_code"),
      buyer_credit_card_prefix: str("First 6 digits of buyer's credit card prefix."),
      currency_code: str("Currency code for transaction - e.g. EUR.", false),
      invoice_address_region: str("Invoice address/region"),
      unit_price: num("Unit price."),
      quantity: num("Quantity Defaults to 1."),
      buyer_tax_number: str("Buyer's tax number - EU VAT number for example."),
      force_country_code: str("Two-letter ISO country code, e.g. FR."),
      order_date: str("Order date in yyyy-MM-dd format, in merchant's timezone."),
      amount: num("Amount."),
      billing_country_code: str("Billing two letter ISO country code."),
      invoice_address_postal_code: str("Invoice address/postal_code"),
      total_amount: num("Total amount."),
      tax_deducted: bool("If the tax is not calculated due to merchant settings or EU B2B transaction."),
    },
  },
  {
    name: "calculate_tax",
    description: "Calculate tax for a transaction from POST /api/v1/tax/calculate.",
    operationId: "calculateTax",
    method: "POST",
    path: "/api/v1/tax/calculate",
    hasBody: true,
  },
  {
    name: "calculate_tax_location",
    description: "Calculate the tax location from GET /api/v1/tax/location/calculate.",
    operationId: "calculateTaxLocation",
    method: "GET",
    path: "/api/v1/tax/location/calculate",
    query: {
      billing_country_code: str("Billing two letter ISO country code."),
      buyer_credit_card_prefix: str("First 6 digits of buyer's credit card prefix."),
    },
  },
  {
    name: "validate_tax_number",
    description: "Validate a VAT number from GET /api/v1/tax/vat_numbers/{tax_number}/validate.",
    operationId: "validateTaxNumber",
    method: "GET",
    path: "/api/v1/tax/vat_numbers/{tax_number}/validate",
    pathParams: { tax_number: str("Tax number", false) },
    query: { country_code: str("Two-letter ISO country code.") },
  },
  {
    name: "list_transactions",
    description: "Browse transactions from GET /api/v1/transactions.",
    operationId: "listTransactions",
    method: "GET",
    path: "/api/v1/transactions",
    query: {
      filter_text: str("Filtering expression"),
      offset: int("Offset"),
      has_note: bool("Return only transactions with a note field set."),
      key_or_custom_id: str("Taxamo provided transaction key or custom id"),
      currency_code: str("Three letter ISO currency code."),
      order_date_to: str("Order date to in yyyy-MM-dd format."),
      sort_reverse: bool("If true, results are sorted in descending order."),
      limit: int("Limit (no more than 1000, defaults to 100)."),
      invoice_number: str("Transaction invoice number."),
      tax_country_codes: str("Comma separated list of two letter ISO tax country codes."),
      statuses: str("Comma separated list of transaction statuses."),
      original_transaction_key: str("Taxamo provided original transaction key"),
      order_date_from: str("Order date from in yyyy-MM-dd format."),
      total_amount_greater_than: str("Return only transactions with total amount greater than given number."),
      format: str("Output format - supports 'csv' value for this operation."),
      total_amount_less_than: str("Return only transactions with total amount less than a given number."),
      tax_country_code: str("Two letter ISO tax country code."),
    },
  },
  {
    name: "create_transaction",
    description: "Store a transaction from POST /api/v1/transactions.",
    operationId: "createTransaction",
    method: "POST",
    path: "/api/v1/transactions",
    hasBody: true,
  },
  {
    name: "cancel_transaction",
    description: "Delete a transaction from DELETE /api/v1/transactions/{key}.",
    operationId: "cancelTransaction",
    method: "DELETE",
    path: "/api/v1/transactions/{key}",
    pathParams: { key: str("Transaction key", false) },
  },
  {
    name: "get_transaction",
    description: "Retrieve transaction data from GET /api/v1/transactions/{key}.",
    operationId: "getTransaction",
    method: "GET",
    path: "/api/v1/transactions/{key}",
    pathParams: { key: str("Transaction key", false) },
  },
  {
    name: "update_transaction",
    description: "Update a transaction from PUT /api/v1/transactions/{key}.",
    operationId: "updateTransaction",
    method: "PUT",
    path: "/api/v1/transactions/{key}",
    pathParams: { key: str("Transaction key.", false) },
    hasBody: true,
  },
  {
    name: "confirm_transaction",
    description: "Confirm a transaction from POST /api/v1/transactions/{key}/confirm.",
    operationId: "confirmTransaction",
    method: "POST",
    path: "/api/v1/transactions/{key}/confirm",
    pathParams: { key: str("Transaction key.", false) },
    hasBody: true,
  },
  {
    name: "email_refund",
    description:
      "Email a credit note from POST /api/v1/transactions/{key}/invoice/refunds/{refund_note_number}/send_email.",
    operationId: "emailRefund",
    method: "POST",
    path: "/api/v1/transactions/{key}/invoice/refunds/{refund_note_number}/send_email",
    pathParams: {
      key: str("Transaction key.", false),
      refund_note_number: str("Refund note id.", false),
    },
    hasBody: true,
  },
  {
    name: "email_invoice",
    description: "Email an invoice from POST /api/v1/transactions/{key}/invoice/send_email.",
    operationId: "emailInvoice",
    method: "POST",
    path: "/api/v1/transactions/{key}/invoice/send_email",
    pathParams: { key: str("Transaction key.", false) },
    hasBody: true,
  },
  {
    name: "list_payments",
    description: "List payments from GET /api/v1/transactions/{key}/payments.",
    operationId: "listPayments",
    method: "GET",
    path: "/api/v1/transactions/{key}/payments",
    pathParams: { key: str("Transaction key.", false) },
    query: {
      limit: str("Max record count (no more than 100, defaults to 10)."),
      offset: str("How many records need to be skipped, defaults to 0."),
    },
  },
  {
    name: "create_payment",
    description: "Register a payment from POST /api/v1/transactions/{key}/payments.",
    operationId: "createPayment",
    method: "POST",
    path: "/api/v1/transactions/{key}/payments",
    pathParams: { key: str("Transaction key.", false) },
    hasBody: true,
  },
  {
    name: "capture_payment",
    description: "Capture a payment from POST /api/v1/transactions/{key}/payments/capture.",
    operationId: "capturePayment",
    method: "POST",
    path: "/api/v1/transactions/{key}/payments/capture",
    pathParams: { key: str("Transaction key.", false) },
  },
  {
    name: "list_refunds",
    description: "Get transaction refunds from GET /api/v1/transactions/{key}/refunds.",
    operationId: "listRefunds",
    method: "GET",
    path: "/api/v1/transactions/{key}/refunds",
    pathParams: { key: str("Transaction key.", false) },
  },
  {
    name: "create_refund",
    description: "Create a refund from POST /api/v1/transactions/{key}/refunds.",
    operationId: "createRefund",
    method: "POST",
    path: "/api/v1/transactions/{key}/refunds",
    pathParams: { key: str("Transaction key.", false) },
    hasBody: true,
  },
  {
    name: "unconfirm_transaction",
    description: "Un-confirm a transaction from POST /api/v1/transactions/{key}/unconfirm.",
    operationId: "unconfirmTransaction",
    method: "POST",
    path: "/api/v1/transactions/{key}/unconfirm",
    pathParams: { key: str("Transaction key.", false) },
    hasBody: true,
  },
  {
    name: "create_sms_token",
    description: "Create an SMS verification token from POST /api/v1/verification/sms.",
    operationId: "createSMSToken",
    method: "POST",
    path: "/api/v1/verification/sms",
    hasBody: true,
  },
  {
    name: "verify_sms_token",
    description: "Verify an SMS token from GET /api/v1/verification/sms/{token}.",
    operationId: "verifySMSToken",
    method: "GET",
    path: "/api/v1/verification/sms/{token}",
    pathParams: { token: str("Provided token.", false) },
  },
];

function buildSchema(config: ToolConfig): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const [key, spec] of Object.entries(config.pathParams ?? {})) {
    shape[key] = spec.schema;
  }
  for (const [key, spec] of Object.entries(config.query ?? {})) {
    shape[key] = spec.schema;
  }
  if (config.hasBody) {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

function toPath(parsed: Record<string, unknown>, keys: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of keys) {
    const value = parsed[key];
    if (typeof value === "string") {
      out[key] = value;
    } else if (typeof value === "number" || typeof value === "boolean") {
      out[key] = String(value);
    }
  }
  return out;
}

function toQuery(parsed: Record<string, unknown>, keys: readonly string[]): Query {
  const out: Query = {};
  for (const key of keys) {
    const value = parsed[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : JSON.stringify(data);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TaxamoClient): readonly McpTool[] {
  return CONFIGS.map((config): McpTool => {
    const schema = buildSchema(config);
    const pathKeys = Object.keys(config.pathParams ?? {});
    const queryKeys = Object.keys(config.query ?? {});
    return {
      name: config.name,
      description: config.description,
      method: config.method,
      path: config.path,
      operationId: config.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const values = parsed.data as Record<string, unknown>;
        try {
          const result = await client.call(config.operationId, {
            path: toPath(values, pathKeys),
            query: toQuery(values, queryKeys),
            body: config.hasBody ? values.body : undefined,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TaxamoClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TaxamoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TaxamoClient());

export type { ClientOptions };
