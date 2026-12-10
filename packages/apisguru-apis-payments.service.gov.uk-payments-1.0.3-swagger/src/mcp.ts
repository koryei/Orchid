import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CreatePaymentResult,
  type GetPaymentResult,
  type PaymentEvents,
  type PaymentSearchResults,
  type Refund,
  type RefundForSearchResult,
  type RefundSearchResults,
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

/** Semantic MCP server exposing every operation of the GOV.UK Pay API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-payments.service.gov.uk-payments-1.0.3-swagger";
const SERVER_VERSION = "1.0.3";

const paymentIdSchema = z.string().min(1).describe("GOV.UK Pay payment identifier");

const refundIdSchema = z.string().min(1).describe("GOV.UK Pay refund identifier");

const paymentStateSchema = z
  .enum(["created", "started", "submitted", "success", "failed", "cancelled", "error"])
  .optional()
  .describe("State of the payments to search");

const createPaymentSchema = z
  .object({
    amount: z.number().int().min(0).max(10_000_000).describe("Amount in pence"),
    description: z.string().min(0).max(255).describe("Payment description"),
    reference: z.string().min(0).max(255).describe("Payment reference"),
    return_url: z.string().min(0).max(2000).describe("Service return URL"),
    delayed_capture: z.boolean().optional().describe("Delayed capture flag"),
    email: z.string().optional().describe("Payer email address"),
    language: z.enum(["en", "cy"]).optional().describe("ISO-639-1 language code for payment pages"),
    metadata: z.record(z.unknown()).optional().describe("Up to 10 name/value metadata pairs"),
    moto: z.boolean().optional().describe("Mail order / telephone order flag"),
    prefilled_cardholder_details: z
      .object({
        billing_address: z
          .object({
            city: z.string().max(255).optional(),
            country: z.string().optional(),
            line1: z.string().max(255).optional(),
            line2: z.string().max(255).optional(),
            postcode: z.string().max(25).optional(),
          })
          .strict()
          .optional(),
        cardholder_name: z.string().max(255).optional(),
      })
      .strict()
      .optional()
      .describe("Prefilled cardholder details"),
  })
  .strict();

const searchPaymentsSchema = z
  .object({
    reference: z.string().optional().describe("Payment reference (exact match, case insensitive)"),
    email: z.string().optional().describe("User email used in the payment"),
    state: paymentStateSchema,
    card_brand: z.string().optional().describe("Card brand used for the payment"),
    from_date: z.string().optional().describe("Inclusive from date, e.g. 2015-08-13T12:35:00Z"),
    to_date: z.string().optional().describe("Exclusive to date, e.g. 2015-08-14T12:35:00Z"),
    page: z.string().optional().describe("Page number, positive integer"),
    display_size: z.string().optional().describe("Results per page, positive integer max 500"),
    cardholder_name: z.string().optional().describe("Name on card"),
    first_digits_card_number: z.string().optional().describe("First six digits of the card number"),
    last_digits_card_number: z.string().optional().describe("Last four digits of the card number"),
    from_settled_date: z.string().optional().describe("Inclusive from settled date, e.g. 2015-08-13"),
    to_settled_date: z.string().optional().describe("Inclusive to settled date, e.g. 2015-08-14"),
  })
  .strict();

const searchRefundsSchema = z
  .object({
    from_date: z.string().optional().describe("Inclusive from date of refunds, e.g. 2015-08-13T12:35:00Z"),
    to_date: z.string().optional().describe("Exclusive to date of refunds, e.g. 2015-08-14T12:35:00Z"),
    from_settled_date: z.string().optional().describe("Inclusive from settled date, e.g. 2015-08-13"),
    to_settled_date: z.string().optional().describe("Inclusive to settled date, e.g. 2015-08-13"),
    page: z.string().optional().describe("Page number, positive integer"),
    display_size: z.string().optional().describe("Results per page, positive integer max 500"),
  })
  .strict();

const paymentIdInputSchema = z.object({ paymentId: paymentIdSchema }).strict();

const paymentRefundInputSchema = z
  .object({
    paymentId: paymentIdSchema,
    refundId: refundIdSchema,
  })
  .strict();

const submitRefundSchema = z
  .object({
    paymentId: paymentIdSchema,
    amount: z.number().int().min(1).max(10_000_000).describe("Amount in pence to refund"),
    refund_amount_available: z
      .number()
      .int()
      .min(1)
      .max(10_000_000)
      .optional()
      .describe("Total amount still available before issuing the refund"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "search_payments",
      description:
        "Search payments by reference, email, state, card details, and 'from'/'to' dates (GET /v1/payments).",
      method: "GET",
      path: "/v1/payments",
      operationId: "Search payments",
      inputSchema: searchPaymentsSchema,
      handler: (input) =>
        run(searchPaymentsSchema, input, async (parsed): Promise<PaymentSearchResults> =>
          client.searchPayments(parsed)
        ),
    },
    {
      name: "create_payment",
      description:
        "Create a new payment for the account associated with the Authorisation token (POST /v1/payments).",
      method: "POST",
      path: "/v1/payments",
      operationId: "Create a payment",
      inputSchema: createPaymentSchema,
      handler: (input) =>
        run(createPaymentSchema, input, async (parsed): Promise<CreatePaymentResult> =>
          client.createPayment(parsed)
        ),
    },
    {
      name: "get_payment",
      description: "Return information about a single payment by its ID (GET /v1/payments/{paymentId}).",
      method: "GET",
      path: "/v1/payments/{paymentId}",
      operationId: "Get a payment",
      inputSchema: paymentIdInputSchema,
      handler: (input) =>
        run(paymentIdInputSchema, input, async (parsed): Promise<GetPaymentResult> =>
          client.getPayment(parsed.paymentId)
        ),
    },
    {
      name: "cancel_payment",
      description:
        "Cancel a payment that is not in a finished state (POST /v1/payments/{paymentId}/cancel).",
      method: "POST",
      path: "/v1/payments/{paymentId}/cancel",
      operationId: "Cancel a payment",
      inputSchema: paymentIdInputSchema,
      handler: (input) =>
        run(paymentIdInputSchema, input, async (parsed): Promise<null> => {
          await client.cancelPayment(parsed.paymentId);
          return null;
        }),
    },
    {
      name: "capture_payment",
      description:
        "Capture a payment that is in the 'submitted' state (POST /v1/payments/{paymentId}/capture).",
      method: "POST",
      path: "/v1/payments/{paymentId}/capture",
      operationId: "Capture a payment",
      inputSchema: paymentIdInputSchema,
      handler: (input) =>
        run(paymentIdInputSchema, input, async (parsed): Promise<null> => {
          await client.capturePayment(parsed.paymentId);
          return null;
        }),
    },
    {
      name: "get_payment_events",
      description: "Return the event history of a payment by its ID (GET /v1/payments/{paymentId}/events).",
      method: "GET",
      path: "/v1/payments/{paymentId}/events",
      operationId: "Get events for a payment",
      inputSchema: paymentIdInputSchema,
      handler: (input) =>
        run(paymentIdInputSchema, input, async (parsed): Promise<PaymentEvents> =>
          client.getPaymentEvents(parsed.paymentId)
        ),
    },
    {
      name: "get_payment_refunds",
      description: "Return every refund issued for a payment (GET /v1/payments/{paymentId}/refunds).",
      method: "GET",
      path: "/v1/payments/{paymentId}/refunds",
      operationId: "Get all refunds for a payment",
      inputSchema: paymentIdInputSchema,
      handler: (input) =>
        run(paymentIdInputSchema, input, async (parsed): Promise<RefundForSearchResult> =>
          client.getPaymentRefunds(parsed.paymentId)
        ),
    },
    {
      name: "submit_payment_refund",
      description: "Submit a refund of a given amount for a payment (POST /v1/payments/{paymentId}/refunds).",
      method: "POST",
      path: "/v1/payments/{paymentId}/refunds",
      operationId: "Submit a refund for a payment",
      inputSchema: submitRefundSchema,
      handler: (input) =>
        run(submitRefundSchema, input, async (parsed): Promise<Refund> =>
          client.submitPaymentRefund(parsed.paymentId, {
            amount: parsed.amount,
            refund_amount_available: parsed.refund_amount_available,
          })
        ),
    },
    {
      name: "get_payment_refund",
      description:
        "Return a single refund of a payment by refund ID (GET /v1/payments/{paymentId}/refunds/{refundId}).",
      method: "GET",
      path: "/v1/payments/{paymentId}/refunds/{refundId}",
      operationId: "Get a payment refund",
      inputSchema: paymentRefundInputSchema,
      handler: (input) =>
        run(paymentRefundInputSchema, input, async (parsed): Promise<Refund> =>
          client.getPaymentRefund(parsed.paymentId, parsed.refundId)
        ),
    },
    {
      name: "search_refunds",
      description: "Search refunds by 'from' and 'to' dates with pagination (GET /v1/refunds).",
      method: "GET",
      path: "/v1/refunds",
      operationId: "Search refunds",
      inputSchema: searchRefundsSchema,
      handler: (input) =>
        run(searchRefundsSchema, input, async (parsed): Promise<RefundSearchResults> =>
          client.searchRefunds(parsed)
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
