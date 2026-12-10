import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Address,
  type BankAccountInput,
  type DocumentInsert,
  type PartnerUpsert,
  type ProductInput,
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

/** Semantic MCP server exposing every operation of the Billingo API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-billingo.hu-3.0.7-openapi";
const SERVER_VERSION = "3.0.7";

const idSchema = z.number().int().positive().describe("Numeric resource identifier");

const listQuerySchema = z
  .object({
    page: z.number().int().min(1).optional().describe("Page number, defaults to 1"),
    per_page: z.number().int().min(1).max(100).optional().describe("Page size between 1 and 100, defaults to 25"),
  })
  .strict();

const idParamSchema = z.object({ id: idSchema }).strict();

const emptySchema = z.object({}).strict();

const addressSchema: z.ZodType<Address> = z
  .object({
    country_code: z.string().describe("ISO 3166-1 alpha-2 country code"),
    post_code: z.string().describe("Postal code"),
    city: z.string().describe("City"),
    address: z.string().describe("Street address"),
  })
  .strict();

const bankAccountSchema = z
  .object({
    name: z.string().min(1).describe("Name of the bank account"),
    account_number: z.string().min(1).describe("Account number"),
    account_number_iban: z.string().optional().describe("IBAN account number"),
    swift: z.string().optional().describe("SWIFT code"),
    currency: z.string().min(1).describe("Currency code, e.g. HUF or EUR"),
    need_qr: z.boolean().optional().describe("Whether a QR code should be printed"),
  })
  .strict();

const partnerUpsertSchema: z.ZodType<PartnerUpsert> = z
  .object({
    name: z.string().min(1).describe("Partner name"),
    address: addressSchema,
    emails: z.array(z.string()).optional().describe("E-mail addresses of the partner"),
    account_number: z.string().optional().describe("Account number"),
    iban: z.string().optional().describe("IBAN"),
    swift: z.string().optional().describe("SWIFT code"),
    phone: z.string().optional().describe("Phone number"),
    taxcode: z.string().optional().describe("Tax number"),
    general_ledger_number: z.string().optional().describe("General ledger number"),
  })
  .strict();

const productSchema: z.ZodType<ProductInput> = z
  .object({
    name: z.string().min(1).describe("Product name"),
    currency: z.string().min(1).describe("Currency code"),
    vat: z.string().min(1).describe("VAT rate code, e.g. 27%"),
    unit: z.string().min(1).describe("Unit of measure, e.g. piece"),
    net_unit_price: z.number().optional().describe("Net unit price"),
    general_ledger_number: z.string().optional().describe("General ledger number"),
    general_ledger_taxcode: z.string().optional().describe("General ledger tax code"),
    comment: z.string().optional().describe("Comment"),
  })
  .strict();

const documentSettingsSchema = z
  .object({
    mediated_service: z.boolean().optional(),
    online_payment: z.enum(["", "Barion", "SimplePay", "no"]).optional(),
    place_id: z.number().int().optional(),
    round: z.enum(["five", "none", "one", "ten"]).optional(),
    without_financial_fulfillment: z.boolean().optional(),
  })
  .strict();

const documentItemSchema = z.union([
  z.object({ product_id: z.number().int(), quantity: z.number() }).strict(),
  z
    .object({
      name: z.string().min(1),
      unit_price: z.number(),
      unit_price_type: z.enum(["gross", "net"]),
      quantity: z.number(),
      unit: z.string(),
      vat: z.string(),
      comment: z.string().optional(),
    })
    .strict(),
]);

const documentInsertSchema: z.ZodType<DocumentInsert> = z
  .object({
    partner_id: z.number().int().describe("Identifier of the partner"),
    block_id: z.number().int().describe("Identifier of the document block"),
    type: z.enum(["advance", "draft", "invoice", "proforma"]).describe("Type of the document"),
    fulfillment_date: z.string().describe("Fulfillment date (YYYY-MM-DD)"),
    due_date: z.string().describe("Due date (YYYY-MM-DD)"),
    payment_method: z.string().min(1).describe("Payment method, e.g. wire_transfer"),
    language: z.enum(["de", "en", "fr", "hr", "hu", "it", "ro", "sk"]).describe("Document language"),
    currency: z.string().min(1).describe("Currency code"),
    conversion_rate: z.number().optional(),
    electronic: z.boolean().optional(),
    paid: z.boolean().optional(),
    items: z.array(documentItemSchema).optional(),
    comment: z.string().optional(),
    settings: documentSettingsSchema.optional(),
    bank_account_id: z.number().int().optional(),
    vendor_id: z.string().optional(),
  })
  .strict();

const paymentHistorySchema = z
  .object({
    date: z.string().describe("Date of the payment (YYYY-MM-DD)"),
    price: z.number().describe("Amount paid"),
    payment_method: z.string().min(1).describe("Payment method"),
    voucher_number: z.string().optional(),
    conversion_rate: z.number().optional(),
  })
  .strict();

const documentQuerySchema = z
  .object({
    page: z.number().int().min(1).optional(),
    per_page: z.number().int().min(1).max(100).optional(),
    block_id: z.number().int().optional(),
    partner_id: z.number().int().optional(),
    payment_method: z.string().optional(),
    payment_status: z.enum(["expired", "none", "outstanding", "paid", "partially_paid"]).optional(),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
    start_number: z.number().int().optional(),
    end_number: z.number().int().optional(),
    start_year: z.number().int().optional(),
    end_year: z.number().int().optional(),
  })
  .strict();

const conversionRateSchema = z
  .object({ from: z.string().min(1).describe("Source currency"), to: z.string().min(1).describe("Target currency") })
  .strict();

const sendDocumentSchema = z
  .object({ id: idSchema, emails: z.array(z.string()).optional().describe("E-mail addresses to send to") })
  .strict();

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Encode raw bytes as base64 without relying on a runtime-specific Buffer. */
export function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const triple = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += BASE64_ALPHABET[(triple >> 18) & 63];
    out += BASE64_ALPHABET[(triple >> 12) & 63];
    out += b1 === undefined ? "=" : BASE64_ALPHABET[(triple >> 6) & 63];
    out += b2 === undefined ? "=" : BASE64_ALPHABET[triple & 63];
  }
  return out;
}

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
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function idWithBodySchema<Body extends z.ZodTypeAny>(body: Body): z.ZodObject<{ id: z.ZodNumber; body: Body }> {
  return z.object({ id: idSchema, body });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const bankAccountBody = idWithBodySchema(bankAccountSchema);
  const partnerBody = idWithBodySchema(partnerUpsertSchema);
  const productBody = idWithBodySchema(productSchema);
  const paymentBody = idWithBodySchema(z.array(paymentHistorySchema));

  const tools: McpTool[] = [
    {
      name: "list_bank_account",
      description: "List all bank accounts of the organization (GET /bank-accounts).",
      method: "GET",
      path: "/bank-accounts",
      operationId: "ListBankAccount",
      inputSchema: listQuerySchema,
      handler: (input) => run(listQuerySchema, input, async (parsed) => client.listBankAccount(parsed)),
    },
    {
      name: "create_bank_account",
      description: "Create a new bank account (POST /bank-accounts).",
      method: "POST",
      path: "/bank-accounts",
      operationId: "CreateBankAccount",
      inputSchema: bankAccountSchema,
      handler: (input) =>
        run(bankAccountSchema, input, async (parsed) => client.createBankAccount(parsed as BankAccountInput)),
    },
    {
      name: "get_bank_account",
      description: "Retrieve a single bank account by id (GET /bank-accounts/{id}).",
      method: "GET",
      path: "/bank-accounts/{id}",
      operationId: "GetBankAccount",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.getBankAccount(parsed.id)),
    },
    {
      name: "update_bank_account",
      description: "Update an existing bank account (PUT /bank-accounts/{id}).",
      method: "PUT",
      path: "/bank-accounts/{id}",
      operationId: "UpdateBankAccount",
      inputSchema: bankAccountBody,
      handler: (input) =>
        run(bankAccountBody, input, async (parsed) =>
          client.updateBankAccount(parsed.id, parsed.body as BankAccountInput)
        ),
    },
    {
      name: "delete_bank_account",
      description: "Delete an existing bank account (DELETE /bank-accounts/{id}).",
      method: "DELETE",
      path: "/bank-accounts/{id}",
      operationId: "DeleteBankAccount",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.deleteBankAccount(parsed.id)),
    },
    {
      name: "get_conversion_rate",
      description: "Get the exchange rate between two currencies (GET /currencies).",
      method: "GET",
      path: "/currencies",
      operationId: "GetConversionRate",
      inputSchema: conversionRateSchema,
      handler: (input) =>
        run(conversionRateSchema, input, async (parsed) => client.getConversionRate(parsed.from, parsed.to)),
    },
    {
      name: "list_document_block",
      description: "List all document blocks, the invoice pads of the organization (GET /document-blocks).",
      method: "GET",
      path: "/document-blocks",
      operationId: "ListDocumentBlock",
      inputSchema: listQuerySchema,
      handler: (input) => run(listQuerySchema, input, async (parsed) => client.listDocumentBlock(parsed)),
    },
    {
      name: "list_document",
      description:
        "List documents with optional filters such as partner, payment status or date range (GET /documents).",
      method: "GET",
      path: "/documents",
      operationId: "ListDocument",
      inputSchema: documentQuerySchema,
      handler: (input) => run(documentQuerySchema, input, async (parsed) => client.listDocument(parsed)),
    },
    {
      name: "create_document",
      description: "Create a new invoice, proforma, draft or advance document (POST /documents).",
      method: "POST",
      path: "/documents",
      operationId: "CreateDocument",
      inputSchema: documentInsertSchema,
      handler: (input) => run(documentInsertSchema, input, async (parsed) => client.createDocument(parsed)),
    },
    {
      name: "get_document",
      description: "Retrieve a single document by id (GET /documents/{id}).",
      method: "GET",
      path: "/documents/{id}",
      operationId: "GetDocument",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.getDocument(parsed.id)),
    },
    {
      name: "cancel_document",
      description: "Cancel a document and return the cancellation document (POST /documents/{id}/cancel).",
      method: "POST",
      path: "/documents/{id}/cancel",
      operationId: "CancelDocument",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.cancelDocument(parsed.id)),
    },
    {
      name: "create_document_from_proforma",
      description: "Create a new document from an existing proforma (POST /documents/{id}/create-from-proforma).",
      method: "POST",
      path: "/documents/{id}/create-from-proforma",
      operationId: "CreateDocumentFromProforma",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.createDocumentFromProforma(parsed.id)),
    },
    {
      name: "download_document",
      description: "Download the PDF of a document, returned as base64 text (GET /documents/{id}/download).",
      method: "GET",
      path: "/documents/{id}/download",
      operationId: "DownloadDocument",
      inputSchema: idParamSchema,
      handler: (input) =>
        run(idParamSchema, input, async (parsed) => {
          const bytes = await client.downloadDocument(parsed.id);
          return { contentType: "application/pdf", byteLength: bytes.length, base64: toBase64(bytes) };
        }),
    },
    {
      name: "get_online_szamla_status",
      description: "Retrieve the Online Számla status of a document (GET /documents/{id}/online-szamla).",
      method: "GET",
      path: "/documents/{id}/online-szamla",
      operationId: "GetOnlineSzamlaStatus",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.getOnlineSzamlaStatus(parsed.id)),
    },
    {
      name: "get_payment",
      description: "Retrieve the payment history of a document (GET /documents/{id}/payments).",
      method: "GET",
      path: "/documents/{id}/payments",
      operationId: "GetPayment",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.getPayment(parsed.id)),
    },
    {
      name: "update_payment",
      description: "Update the payment history of a document (PUT /documents/{id}/payments).",
      method: "PUT",
      path: "/documents/{id}/payments",
      operationId: "UpdatePayment",
      inputSchema: paymentBody,
      handler: (input) => run(paymentBody, input, async (parsed) => client.updatePayment(parsed.id, parsed.body)),
    },
    {
      name: "delete_payment",
      description: "Delete all payment history entries of a document (DELETE /documents/{id}/payments).",
      method: "DELETE",
      path: "/documents/{id}/payments",
      operationId: "DeletePayment",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.deletePayment(parsed.id)),
    },
    {
      name: "get_public_url",
      description: "Retrieve a public download URL for a document (GET /documents/{id}/public-url).",
      method: "GET",
      path: "/documents/{id}/public-url",
      operationId: "GetPublicUrl",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.getPublicUrl(parsed.id)),
    },
    {
      name: "send_document",
      description: "Send the invoice to the given e-mail addresses (POST /documents/{id}/send).",
      method: "POST",
      path: "/documents/{id}/send",
      operationId: "SendDocument",
      inputSchema: sendDocumentSchema,
      handler: (input) =>
        run(sendDocumentSchema, input, async (parsed) =>
          client.sendDocument(parsed.id, parsed.emails ? { emails: parsed.emails } : {})
        ),
    },
    {
      name: "get_organization_data",
      description: "Retrieve the data of the organization (GET /organization).",
      method: "GET",
      path: "/organization",
      operationId: "GetOrganizationData",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getOrganizationData()),
    },
    {
      name: "list_partner",
      description: "List all partners, the clients of the organization (GET /partners).",
      method: "GET",
      path: "/partners",
      operationId: "ListPartner",
      inputSchema: listQuerySchema,
      handler: (input) => run(listQuerySchema, input, async (parsed) => client.listPartner(parsed)),
    },
    {
      name: "create_partner",
      description: "Create a new partner (POST /partners).",
      method: "POST",
      path: "/partners",
      operationId: "CreatePartner",
      inputSchema: partnerUpsertSchema,
      handler: (input) => run(partnerUpsertSchema, input, async (parsed) => client.createPartner(parsed)),
    },
    {
      name: "get_partner",
      description: "Retrieve a single partner by id (GET /partners/{id}).",
      method: "GET",
      path: "/partners/{id}",
      operationId: "GetPartner",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.getPartner(parsed.id)),
    },
    {
      name: "update_partner",
      description: "Update an existing partner (PUT /partners/{id}).",
      method: "PUT",
      path: "/partners/{id}",
      operationId: "UpdatePartner",
      inputSchema: partnerBody,
      handler: (input) => run(partnerBody, input, async (parsed) => client.updatePartner(parsed.id, parsed.body)),
    },
    {
      name: "delete_partner",
      description: "Delete an existing partner (DELETE /partners/{id}).",
      method: "DELETE",
      path: "/partners/{id}",
      operationId: "DeletePartner",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.deletePartner(parsed.id)),
    },
    {
      name: "list_product",
      description: "List all products (GET /products).",
      method: "GET",
      path: "/products",
      operationId: "ListProduct",
      inputSchema: listQuerySchema,
      handler: (input) => run(listQuerySchema, input, async (parsed) => client.listProduct(parsed)),
    },
    {
      name: "create_product",
      description: "Create a new product (POST /products).",
      method: "POST",
      path: "/products",
      operationId: "CreateProduct",
      inputSchema: productSchema,
      handler: (input) => run(productSchema, input, async (parsed) => client.createProduct(parsed)),
    },
    {
      name: "get_product",
      description: "Retrieve a single product by id (GET /products/{id}).",
      method: "GET",
      path: "/products/{id}",
      operationId: "GetProduct",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.getProduct(parsed.id)),
    },
    {
      name: "update_product",
      description: "Update an existing product (PUT /products/{id}).",
      method: "PUT",
      path: "/products/{id}",
      operationId: "UpdateProduct",
      inputSchema: productBody,
      handler: (input) => run(productBody, input, async (parsed) => client.updateProduct(parsed.id, parsed.body)),
    },
    {
      name: "delete_product",
      description: "Delete an existing product (DELETE /products/{id}).",
      method: "DELETE",
      path: "/products/{id}",
      operationId: "DeleteProduct",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.deleteProduct(parsed.id)),
    },
    {
      name: "get_id",
      description: "Convert a legacy ID to an API v3 ID (GET /utils/convert-legacy-id/{id}).",
      method: "GET",
      path: "/utils/convert-legacy-id/{id}",
      operationId: "GetId",
      inputSchema: idParamSchema,
      handler: (input) => run(idParamSchema, input, async (parsed) => client.getId(parsed.id)),
    },
  ];
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
