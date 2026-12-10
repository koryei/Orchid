import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiUsage,
  type ClientOptions,
  type ConvertPrice,
  type CountryCodeCheck,
  type CreateInvoice,
  type CurrencyConversion,
  type IpCheck,
  type RetrieveInvoice,
  type UpdateInvoice,
  type VatRates,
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

/** Semantic MCP server exposing every operation of the VAT API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vatapi.com-1-swagger";
const SERVER_VERSION = "1.0.0";

const rateBand = z
  .object({
    applies_to: z.string().optional(),
    value: z.number().int().min(0),
  })
  .strict();

const countryRates = z
  .object({
    parking: rateBand,
    reduced: rateBand,
    reduced_alt: rateBand,
    standard: z.object({ value: z.number().int().min(0) }).strict(),
    super_reduced: rateBand,
  })
  .strict();

const invoiceItem = z
  .object({
    description: z.string().min(1).describe("The item line description"),
    price_each: z.number().int().describe("The price of the individual item (Ex VAT)"),
    quantity: z.number().int().describe("The quantity of the item"),
    vat_rate: z.number().int().describe("The VAT rate at which the item is charged"),
  })
  .strict();

const invoiceId = z
  .object({ id: z.number().int().describe("The invoice id") })
  .strict();

const invoiceData = z
  .object({
    business_address: z.string().describe("Your business address"),
    business_name: z.string().describe("Your business name"),
    conversion_rate: z.number().int().optional().describe("The rate of conversion at time of supply"),
    currency_code: z.string().describe("3 character currency code for invoice"),
    currency_code_conversion: z
      .string()
      .optional()
      .describe("3 character currency code to be converted from the original transaction currency"),
    customer_address: z.string().optional().describe("Your customers address"),
    customer_name: z.string().optional().describe("Your customers name or trading name"),
    customer_vat_number: z.string().optional().describe("Optional customers VAT number"),
    date: z.string().optional().describe("The date the invoice was issued"),
    discount_rate: z.string().optional().describe("The discount rate per item"),
    items: z.array(invoiceItem).min(1).describe("An array of your invoice items"),
    notes: z.string().optional().describe("Add a note to the invoice"),
    price_type: z
      .string()
      .optional()
      .describe("Set to 'incl' when prices already include VAT, otherwise 'excl' is assumed"),
    tax_point: z.string().optional().describe("The time of supply if different from the invoice date"),
    type: z.string().describe("The type of invoice: either 'sale' or 'refund'"),
    vat_number: z.string().describe("Your VAT number"),
    zero_rated: z.string().optional().describe("Set to true to zero-rate the VAT"),
  })
  .strict();

const invoiceUpdate = z
  .object({
    business_address: z.string().describe("Your business address"),
    business_name: z.string().describe("Your business name"),
    conversion_rate: z.number().int().optional().describe("The rate of conversion at time of supply"),
    currency_code: z.string().describe("3 character currency code for invoice"),
    currency_code_conversion: z
      .string()
      .optional()
      .describe("3 character currency code to be converted from the original transaction currency"),
    customer_address: z.string().optional().describe("Your customers address"),
    customer_name: z.string().optional().describe("Your customers name or trading name"),
    customervat_number: z.string().describe("Customers VAT number"),
    date: z.string().optional().describe("The date the invoice was issued"),
    discount_rate: z.string().optional().describe("The discount rate per item"),
    items: z.array(invoiceItem).min(1).describe("An array of your invoice items"),
    logo_url: z.string().optional().describe("An SSL hosted URL to your logo image"),
    notes: z.string().optional().describe("Add a note to the invoice"),
    tax_point: z.string().optional().describe("The time of supply if different from the invoice date"),
    type: z.string().describe("The type of invoice: either 'sale' or 'refund'"),
    vat_number: z.string().optional().describe("Your VAT number"),
  })
  .strict();

const emptyInput = z.object({}).strict();

const responseTypeField = {
  responseType: z
    .string()
    .optional()
    .describe("Set to XML to receive an XML response, JSON is returned by default"),
};

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const countryCodeSchema = z
    .object({ code: z.string().min(1).describe("The 2 digit country code"), ...responseTypeField })
    .strict();
  const currencySchema = z
    .object({
      currency_from: z.string().min(1).describe("The currency code you are converting from"),
      currency_to: z.string().min(1).describe("The currency code you are converting to"),
      amount: z.number().int().optional().describe("Optional amount to convert; omit for the current rate"),
      ...responseTypeField,
    })
    .strict();
  const createInvoiceSchema = z
    .object({ invoice: invoiceData, ...responseTypeField })
    .strict();
  const invoiceIdSchema = z
    .object({ id: invoiceId.shape.id, ...responseTypeField })
    .strict();
  const updateInvoiceSchema = z
    .object({ id: invoiceId.shape.id, invoice: invoiceUpdate, ...responseTypeField })
    .strict();
  const ipSchema = z
    .object({ address: z.string().min(1).describe("The IP address to search against"), ...responseTypeField })
    .strict();
  const usageSchema = z.object({ ...responseTypeField }).strict();
  const vatNumberSchema = z
    .object({ vatid: z.string().min(1).describe("The VAT number to validate"), ...responseTypeField })
    .strict();
  const priceSchema = z
    .object({
      code: z.string().min(1).describe("The 2 digit country code"),
      country_rate: z.string().optional().describe("The VAT rate to get the price for, default: standard"),
      price: z.number().int().describe("The price you want converting"),
      type: z
        .string()
        .optional()
        .describe("Set to 'incl' when the price includes VAT, otherwise 'excl' is assumed"),
      ...responseTypeField,
    })
    .strict();
  const ratesSchema = z.object({ ...responseTypeField }).strict();

  return [
    {
      name: "country_code_check",
      description:
        "Retrieve a countries VAT rates by its 2 digit country code (GET /country-code-check).",
      method: "GET",
      path: "/country-code-check",
      operationId: "country_code_check",
      inputSchema: countryCodeSchema,
      handler: (input) =>
        run(countryCodeSchema, input, (parsed): Promise<CountryCodeCheck> =>
          client.countryCodeCheck(
            { code: parsed.code },
            { responseType: parsed.responseType }
          )
        ),
    },
    {
      name: "currency_conversion",
      description: "Convert a currency, optionally for a specific amount (GET /currency-conversion).",
      method: "GET",
      path: "/currency-conversion",
      operationId: "currency_conversion",
      inputSchema: currencySchema,
      handler: (input) =>
        run(currencySchema, input, (parsed): Promise<CurrencyConversion> =>
          client.currencyConversion(
            { currency_from: parsed.currency_from, currency_to: parsed.currency_to, amount: parsed.amount },
            { responseType: parsed.responseType }
          )
        ),
    },
    {
      name: "create_invoice",
      description: "Create a VAT invoice from invoice data (POST /invoice).",
      method: "POST",
      path: "/invoice",
      operationId: "create_invoice",
      inputSchema: createInvoiceSchema,
      handler: (input) =>
        run(createInvoiceSchema, input, (parsed): Promise<CreateInvoice> =>
          client.createInvoice(parsed.invoice, { responseType: parsed.responseType })
        ),
    },
    {
      name: "invoice_delete",
      description: "Delete an invoice by id (DELETE /invoice/{id}).",
      method: "DELETE",
      path: "/invoice/{id}",
      operationId: "invoice_delete",
      inputSchema: invoiceIdSchema,
      handler: (input) =>
        run(invoiceIdSchema, input, async (parsed): Promise<string> => {
          await client.deleteInvoice({ id: parsed.id }, { responseType: parsed.responseType });
          return "deleted";
        }),
    },
    {
      name: "get_invoice",
      description: "Retrieve an invoice by id (GET /invoice/{id}).",
      method: "GET",
      path: "/invoice/{id}",
      operationId: "get_invoice",
      inputSchema: invoiceIdSchema,
      handler: (input) =>
        run(invoiceIdSchema, input, (parsed): Promise<RetrieveInvoice> =>
          client.getInvoice({ id: parsed.id }, { responseType: parsed.responseType })
        ),
    },
    {
      name: "invoice_update",
      description: "Update an existing invoice by id (PUT /invoice/{id}).",
      method: "PUT",
      path: "/invoice/{id}",
      operationId: "invoice_update",
      inputSchema: updateInvoiceSchema,
      handler: (input) =>
        run(updateInvoiceSchema, input, (parsed): Promise<UpdateInvoice> =>
          client.updateInvoice({ id: parsed.id }, parsed.invoice, { responseType: parsed.responseType })
        ),
    },
    {
      name: "ip_check",
      description: "Retrieve a countries VAT rates from an IP address (GET /ip-check).",
      method: "GET",
      path: "/ip-check",
      operationId: "ip_check",
      inputSchema: ipSchema,
      handler: (input) =>
        run(ipSchema, input, (parsed): Promise<IpCheck> =>
          client.ipCheck({ address: parsed.address }, { responseType: parsed.responseType })
        ),
    },
    {
      name: "api_usage",
      description: "Check api requests remaining on the current subscription plan (GET /usage-check).",
      method: "GET",
      path: "/usage-check",
      operationId: "api_usage",
      inputSchema: usageSchema,
      handler: (input) =>
        run(usageSchema, input, (parsed): Promise<ApiUsage> =>
          client.usageCheck({ responseType: parsed.responseType })
        ),
    },
    {
      name: "vat_number_validate",
      description: "Validate a VAT number (GET /vat-number-check).",
      method: "GET",
      path: "/vat-number-check",
      operationId: "vat_number_validate",
      inputSchema: vatNumberSchema,
      handler: (input) =>
        run(vatNumberSchema, input, (parsed): Promise<unknown> =>
          client.validateVatNumber({ vatid: parsed.vatid }, { responseType: parsed.responseType })
        ),
    },
    {
      name: "convert_price",
      description: "Convert a price to or from a VAT price (GET /vat-price).",
      method: "GET",
      path: "/vat-price",
      operationId: "convert_price",
      inputSchema: priceSchema,
      handler: (input) =>
        run(priceSchema, input, (parsed): Promise<ConvertPrice> =>
          client.convertPrice(
            { code: parsed.code, country_rate: parsed.country_rate, price: parsed.price, type: parsed.type },
            { responseType: parsed.responseType }
          )
        ),
    },
    {
      name: "vat_rates",
      description: "Retrieve all current EU VAT rates (GET /vat-rates).",
      method: "GET",
      path: "/vat-rates",
      operationId: "vat_rates",
      inputSchema: ratesSchema,
      handler: (input) =>
        run(ratesSchema, input, (parsed): Promise<VatRates> =>
          client.vatRates({ responseType: parsed.responseType })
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

export {
  countryRates,
  emptyInput,
  invoiceData,
  invoiceId,
  invoiceItem,
  invoiceUpdate,
  rateBand,
};

export type { ClientOptions };
