import { z } from "zod";
import { ApiError, QualpayClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Qualpay Payment Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-qualpay.com-1.7.0-swagger";
const SERVER_VERSION = "1.7.0";

const merchantId = z.number().int().describe("Unique identifier on the Qualpay system");

const merchantFields = {
  merchant_id: merchantId,
  developer_id: z.string().optional().describe("Integration identifier, e.g. QualpayV1.2"),
  echo_fields: z.string().optional().describe("JSON array of data echoed back in the response"),
  loc_id: z.string().optional().describe("Location identifier when a merchant has several"),
  profile_id: z.string().optional().describe("Explicit Payment Gateway profile identifier"),
  report_data: z.string().optional().describe("JSON array of data reported in Qualpay Manager"),
  retry_attempt: z.number().int().optional().describe("Retry counter for the retry_id"),
  retry_id: z.number().int().optional().describe("Merchant generated request identifier"),
  session_id: z.string().optional().describe("Internal session identifier"),
  user_id: z.number().int().optional().describe("Internal user identifier"),
  vendor_id: z.number().int().optional().describe("Vendor identifier for the request"),
};

const cardFields = {
  card_number: z.string().optional().describe("Cardholder card number"),
  card_id: z.string().optional().describe("Card Vault token from a tokenize request"),
  card_swipe: z.string().optional().describe("Track 1 or track 2 magnetic stripe data"),
  cardholder_name: z.string().optional().describe("Cardholder name stored in the Card Vault"),
  exp_date: z.string().optional().describe("Expiration date in MMYY format"),
  cvv2: z.string().optional().describe("CVV2 or CID value from the signature panel"),
  avs_address: z.string().optional().describe("Cardholder street address"),
  avs_zip: z.string().optional().describe("Cardholder zip code"),
  customer_id: z.string().optional().describe("Merchant established customer identifier"),
  email_address: z.array(z.string()).optional().describe("Email addresses for the receipt"),
  tokenize: z.boolean().optional().describe("Store the cardholder data and return a card_id"),
  tr_number: z.string().optional().describe("Bank transit/routing number for ACH"),
  dda_number: z.string().optional().describe("Owner account number at the bank for ACH"),
  type_id: z.string().optional().describe("Bank account type: C, S, K or V"),
  payload_apple_pay: z.string().optional().describe("Apple Pay payload"),
  payload_google_pay: z.string().optional().describe("Google Pay payload"),
};

const customerSchema = z
  .object({
    billing_addr1: z.string().optional(),
    billing_addr2: z.string().optional(),
    billing_city: z.string().optional(),
    billing_country: z.string().optional(),
    billing_country_code: z.string().optional(),
    billing_state: z.string().optional(),
    billing_zip: z.string().optional(),
    billing_zip4: z.string().optional(),
    customer_email: z.string().optional(),
    customer_firm_name: z.string().optional(),
    customer_first_name: z.string().optional(),
    customer_last_name: z.string().optional(),
    customer_phone: z.string().optional(),
    shipping_addresses: z
      .array(
        z.object({
          primary: z.boolean().optional(),
          shipping_addr1: z.string(),
          shipping_addr2: z.string().optional(),
          shipping_city: z.string(),
          shipping_country: z.string().optional(),
          shipping_country_code: z.string().optional(),
          shipping_firm_name: z.string().optional(),
          shipping_first_name: z.string(),
          shipping_last_name: z.string(),
          shipping_state: z.string(),
          shipping_zip: z.string(),
          shipping_zip4: z.string().optional(),
        })
      )
      .optional(),
  })
  .strict();

const ardefSchema = z
  .object({
    merchant_id: merchantId,
    card_number: z.string().min(1).describe("Cardholder card number"),
  })
  .strict();

const transactionSchema = z
  .object({
    ...merchantFields,
    ...cardFields,
    customer: customerSchema.optional().describe("Customer billing and shipping details"),
    amt_tran: z.number().optional().describe("Total transaction amount"),
    amt_tax: z.number().optional().describe("Sales tax included in amt_tran"),
    amt_fbo: z.number().optional().describe("Amount transferred to the FBO account"),
    amt_convenience_fee: z.number().optional().describe("Convenience fee amount"),
    amt_tran_fee: z.number().optional().describe("Surcharge amount"),
    auth_code: z.string().optional().describe("6 character authorization code for force"),
    customer_code: z.string().optional().describe("Reference code supplied by the cardholder"),
    customer_email: z.string().optional().describe("Deprecated comma separated receipt emails"),
    dba_name: z.string().optional().describe("Dynamic DBA name for the statement"),
    dba_suffix: z.string().optional().describe("Negative option marketing suffix"),
    duplicate_seconds: z.number().int().optional().describe("Duplicate transaction window"),
    email_receipt: z.boolean().optional().describe("Send a receipt to customer_email"),
    fbo_id: z.number().int().optional().describe("For Benefit Of merchant account id"),
    line_items: z.string().optional().describe("JSON array of Level 3 line item details"),
    merch_ref_num: z.string().optional().describe("Merchant reference value stored with data"),
    moto_ecomm_ind: z
      .string()
      .optional()
      .describe("MOTO/e-commerce indicator: 0, 1, 2, 3, 5, 6 or 7"),
    partial_auth: z.boolean().optional().describe("Allow approval of a partial amount"),
    pg_id: z.string().optional().describe("PG ID of a previously authorized transaction"),
    purchase_id: z.string().optional().describe("Purchase identifier (invoice number)"),
    subscription_id: z.number().int().optional().describe("Recurring subscription identifier"),
    tran_currency: z.number().int().optional().describe("ISO numeric currency code"),
    client_ip: z.string().optional().describe("Client IP address"),
    cavv_3ds: z.string().optional().describe("Base64 encoded 3-D Secure CAVV"),
    xid_3ds: z.string().optional().describe("Base64 encoded 3-D Secure XID"),
    emv_tran_id: z.string().optional().describe("Base64 encoded MasterCard UCAF transaction id"),
    mc_ucaf_data: z.string().optional().describe("Base64 encoded MasterCard UCAF field data"),
    mc_ucaf_ind: z.string().optional().describe("MasterCard UCAF collection indicator"),
  })
  .strict();

const batchCloseSchema = z
  .object({
    ...merchantFields,
    tran_currency: z.number().int().optional().describe("ISO numeric currency code"),
  })
  .strict();

const captureSchema = z
  .object({
    ...merchantFields,
    pgIdOrig: z.string().min(1).describe("PG ID of the authorized transaction"),
    amt_tran: z.number().describe("Total amount to capture"),
  })
  .strict();

const emailReceiptSchema = z
  .object({
    ...merchantFields,
    pgId: z.string().min(1).describe("PG ID of the transaction"),
    email_address: z.array(z.string()).min(1).describe("Email addresses for the receipt"),
    logo_url: z.string().optional().describe("Link to the logo image on the receipt"),
  })
  .strict();

const expireTokenSchema = z
  .object({
    ...merchantFields,
    card_id: z.string().min(1).describe("Card Vault token to expire"),
  })
  .strict();

const rechargeSchema = z
  .object({
    ...merchantFields,
    pgIdOrig: z.string().min(1).describe("PG ID of the original transaction"),
    amt_tran: z.number().describe("Amount to recharge"),
  })
  .strict();

const refundSchema = z
  .object({
    ...merchantFields,
    pgIdOrig: z.string().min(1).describe("PG ID of the captured transaction"),
    amt_tran: z.number().describe("Total amount to refund"),
  })
  .strict();

const tokenizeSchema = z
  .object({
    ...merchantFields,
    ...cardFields,
    exp_date: z.string().min(1).describe("Expiration date in MMYY format"),
    single_use: z.boolean().optional().describe("Generate a single-use token"),
    client_ip: z.string().optional().describe("Client IP address"),
  })
  .strict();

const verifySchema = z
  .object({
    ...merchantFields,
    ...cardFields,
    card_number: z.string().min(1).describe("Cardholder card number"),
    merch_ref_num: z.string().optional().describe("Merchant reference value"),
    moto_ecomm_ind: z.string().optional().describe("MOTO/e-commerce indicator"),
  })
  .strict();

const voidSchema = z
  .object({
    ...merchantFields,
    pgIdOrig: z.string().min(1).describe("PG ID of the transaction to void"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
export function createMcpTools(client: QualpayClient): readonly McpTool[] {
  return [
    {
      name: "get_card_type_information",
      description:
        "Get card type information (funding source, issuer country, commercial level) for Visa, Mastercard and Discover from POST /ardef.",
      method: "POST",
      path: "/ardef",
      operationId: "Get Card Type Information",
      inputSchema: ardefSchema,
      handler: (input) => run(ardefSchema, input, (parsed) => client.getCardType(parsed)),
    },
    {
      name: "authorize_transaction",
      description:
        "Authorize a credit card for capture at a later time from POST /auth. Authorizations are voided automatically after 28 days.",
      method: "POST",
      path: "/auth",
      operationId: "Authorization",
      inputSchema: transactionSchema,
      handler: (input) => run(transactionSchema, input, (parsed) => client.authorize(parsed)),
    },
    {
      name: "close_batch",
      description: "Close the open batch from POST /batchClose instead of waiting for the daily automatic close.",
      method: "POST",
      path: "/batchClose",
      operationId: "Batch Close",
      inputSchema: batchCloseSchema,
      handler: (input) => run(batchCloseSchema, input, (parsed) => client.batchClose(parsed)),
    },
    {
      name: "capture_authorized_transaction",
      description:
        "Capture an authorized transaction for any amount up to the authorized amount from POST /capture/{pgIdOrig}. A transaction can only be captured once.",
      method: "POST",
      path: "/capture/{pgIdOrig}",
      operationId: "Capture",
      inputSchema: captureSchema,
      handler: (input) =>
        run(captureSchema, input, (parsed) => {
          const { pgIdOrig, ...body } = parsed;
          return client.capture(pgIdOrig, body);
        }),
    },
    {
      name: "issue_credit",
      description: "Issue an unlinked credit to the cardholder from POST /credit.",
      method: "POST",
      path: "/credit",
      operationId: "Credit",
      inputSchema: transactionSchema,
      handler: (input) => run(transactionSchema, input, (parsed) => client.credit(parsed)),
    },
    {
      name: "send_transaction_receipt",
      description: "Email the receipt of a successful transaction to one or more addresses from POST /emailReceipt/{pgId}.",
      method: "POST",
      path: "/emailReceipt/{pgId}",
      operationId: "Send Receipt",
      inputSchema: emailReceiptSchema,
      handler: (input) =>
        run(emailReceiptSchema, input, (parsed) => {
          const { pgId, ...body } = parsed;
          return client.emailReceipt(pgId, body);
        }),
    },
    {
      name: "expire_token",
      description: "Expire a stored card token so it can no longer be used from POST /expireToken.",
      method: "POST",
      path: "/expireToken",
      operationId: "Expire",
      inputSchema: expireTokenSchema,
      handler: (input) => run(expireTokenSchema, input, (parsed) => client.expireToken(parsed)),
    },
    {
      name: "force_transaction_approval",
      description:
        "Force an approval after a declined online authorization when a voice or ARU authorization code exists, from POST /force.",
      method: "POST",
      path: "/force",
      operationId: "Force",
      inputSchema: transactionSchema,
      handler: (input) => run(transactionSchema, input, (parsed) => client.force(parsed)),
    },
    {
      name: "recharge_transaction",
      description:
        "Create a new sale using the cardholder data of a previous successful transaction from POST /recharge/{pgIdOrig}.",
      method: "POST",
      path: "/recharge/{pgIdOrig}",
      operationId: "Recharge",
      inputSchema: rechargeSchema,
      handler: (input) =>
        run(rechargeSchema, input, (parsed) => {
          const { pgIdOrig, ...body } = parsed;
          return client.recharge(pgIdOrig, body);
        }),
    },
    {
      name: "refund_transaction",
      description:
        "Return money to the cardholder for a previously captured transaction from POST /refund/{pgIdOrig}. Partial refunds are allowed.",
      method: "POST",
      path: "/refund/{pgIdOrig}",
      operationId: "Refund",
      inputSchema: refundSchema,
      handler: (input) =>
        run(refundSchema, input, (parsed) => {
          const { pgIdOrig, ...body } = parsed;
          return client.refund(pgIdOrig, body);
        }),
    },
    {
      name: "sale",
      description: "Authorize and immediately capture a transaction from POST /sale.",
      method: "POST",
      path: "/sale",
      operationId: "Sale",
      inputSchema: transactionSchema,
      handler: (input) => run(transactionSchema, input, (parsed) => client.sale(parsed)),
    },
    {
      name: "tokenize_card",
      description: "Store cardholder data in the Card Vault and receive a card_id from POST /tokenize.",
      method: "POST",
      path: "/tokenize",
      operationId: "Tokenize",
      inputSchema: tokenizeSchema,
      handler: (input) => run(tokenizeSchema, input, (parsed) => client.tokenize(parsed)),
    },
    {
      name: "verify_card",
      description: "Verify cardholder information without authorizing the card from POST /verify.",
      method: "POST",
      path: "/verify",
      operationId: "Verify",
      inputSchema: verifySchema,
      handler: (input) => run(verifySchema, input, (parsed) => client.verify(parsed)),
    },
    {
      name: "void_transaction",
      description:
        "Void a previously authorized transaction from POST /void/{pgIdOrig}. Captured transactions can be voided until the batch closes.",
      method: "POST",
      path: "/void/{pgIdOrig}",
      operationId: "Void",
      inputSchema: voidSchema,
      handler: (input) =>
        run(voidSchema, input, (parsed) => {
          const { pgIdOrig, ...body } = parsed;
          return client.voidTransaction(pgIdOrig, body);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: QualpayClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new QualpayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new QualpayClient());

export type { ClientOptions };
