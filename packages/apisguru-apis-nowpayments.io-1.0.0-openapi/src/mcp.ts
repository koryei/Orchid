import { z } from "zod";
import { ApiError, NowPaymentsClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the NOWPayments API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nowpayments.io-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Identifier segment used for resource ids (payment, plan, subscription, sub-partner). */
const idSegment = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(128)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

/** Optional scalar query parameter. */
const optionalScalar = (label: string, example: string): z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>> =>
  z
    .union([z.string().max(256), z.number()])
    .optional()
    .describe(`${label} (example: ${example})`);

const emptySchema = z.object({}).strict();

const paymentQuerySchema = z
  .object({
    limit: optionalScalar("number of records in one page (1-500)", "10"),
    page: optionalScalar("page number (0 to pagesCount-1)", "0"),
    sortBy: optionalScalar("sort field", "created_at"),
    orderBy: optionalScalar("asc or desc", "asc"),
    dateFrom: optionalScalar("period start date", "2020-01-01"),
    dateTo: optionalScalar("period end date", "2021-01-01"),
  })
  .strict();

const idSchema = z.object({ id: idSegment("resource id", "5524759814") }).strict();

const paymentEstimateSchema = z
  .object({ id: idSegment("payment id", "4455667788") })
  .strict();

const paymentStatusSchema = z
  .object({ payment_id: idSegment("payment id", "5524759814") })
  .strict();

const verifyPayoutSchema = z
  .object({
    withdrawalsId: idSegment("payout (batch withdrawal) id", "5000000191"),
    verification_code: z
      .string()
      .min(1)
      .max(32)
      .regex(/^[0-9A-Za-z-]+$/, "verification_code must be alphanumeric")
      .describe("2FA code from the Google Auth app or the registration email"),
  })
  .strict();

const estimateSchema = z
  .object({
    amount: optionalScalar("amount in the source currency", "3999.5000"),
    currency_from: optionalScalar("fiat or crypto source currency", "usd"),
    currency_to: optionalScalar("target cryptocurrency", "btc"),
  })
  .strict();

const minAmountSchema = z
  .object({
    currency_from: optionalScalar("source currency", "eth"),
    currency_to: optionalScalar("target currency", "trx"),
  })
  .strict();

const subPartnersSchema = z
  .object({
    id: optionalScalar("sub-partner id or list of ids", "111"),
    offset: optionalScalar("pagination offset (default 0)", "0"),
    limit: optionalScalar("page size (default 10)", "10"),
    order: optionalScalar("ASC or DESC", "DESC"),
  })
  .strict();

const transfersSchema = z
  .object({
    id: optionalScalar("transfer id or list of ids", "111"),
    status: optionalScalar("WAITING / CREATED / FINISHED / REJECTED", "CREATED"),
    limit: optionalScalar("page size (default 10)", "10"),
    offset: optionalScalar("pagination offset (default 0)", "0"),
    order: optionalScalar("ASC or DESC", "ASC"),
  })
  .strict();

const subscriptionsSchema = z
  .object({
    status: optionalScalar("WAITING_PAY / PAID / PARTIALLY_PAID / EXPIRED", "PAID"),
    subscription_plan_id: optionalScalar("subscription plan id", "111394288"),
    is_active: optionalScalar("true or false", "false"),
    limit: optionalScalar("page size", "10"),
    offset: optionalScalar("pagination offset", "0"),
  })
  .strict();

const planListSchema = z
  .object({
    limit: optionalScalar("page size", "10"),
    offset: optionalScalar("pagination offset", "3"),
  })
  .strict();

const planIdSchema = z.object({ planId: idSegment("subscription plan id", "76215585") }).strict();

const updatePlanSchema = z
  .object({
    planId: idSegment("subscription plan id", "76215585"),
    amount: z.number().positive().optional().describe("new plan amount"),
    currency: z.string().min(1).max(16).optional().describe("plan currency, e.g. usd"),
    interval_day: z.number().int().positive().optional().describe("charge interval in days"),
    title: z.string().min(1).max(256).optional().describe("human readable plan title"),
  })
  .strict();

const subscriptionIdSchema = z
  .object({ subId: idSegment("recurring payment id", "1515573197") })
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
export function createMcpTools(client: NowPaymentsClient): readonly McpTool[] {
  return [
    {
      name: "get_estimated_price",
      description:
        "Calculate the approximate price in cryptocurrency for a given value in Fiat currency (usd, eur, nzd, brl, gbp).",
      method: "GET",
      path: "/v1/estimate",
      operationId: "getEstimatedPrice",
      inputSchema: estimateSchema,
      handler: (input) =>
        run(estimateSchema, input, (parsed) =>
          client.getEstimatedPrice({
            amount: parsed.amount,
            currency_from: parsed.currency_from,
            currency_to: parsed.currency_to,
          })
        ),
    },
    {
      name: "get_minimum_payment_amount",
      description:
        "Get the minimum payment amount for a currency pair, optionally including the fiat equivalent.",
      method: "GET",
      path: "/v1/min-amount",
      operationId: "getTheMinimumPaymentAmount",
      inputSchema: minAmountSchema,
      handler: (input) =>
        run(minAmountSchema, input, (parsed) =>
          client.getMinimumPaymentAmount({
            currency_from: parsed.currency_from,
            currency_to: parsed.currency_to,
          })
        ),
    },
    {
      name: "get_list_of_payments",
      description:
        "Return the paginated list of every payment created with the API key, filterable by date and sortable.",
      method: "GET",
      path: "/v1/payment/",
      operationId: "getListOfPayments",
      inputSchema: paymentQuerySchema,
      handler: (input) => run(paymentQuerySchema, input, (parsed) => client.getListOfPayments(parsed)),
    },
    {
      name: "get_update_payment_estimate",
      description:
        "Get the current estimate of a payment and refresh it when the previous estimate has expired.",
      method: "POST",
      path: "/v1/payment/{id}/update-merchant-estimate",
      operationId: "getUpdatePaymentEstimate",
      inputSchema: paymentEstimateSchema,
      handler: (input) =>
        run(paymentEstimateSchema, input, (parsed) => client.getUpdatePaymentEstimate(parsed.id)),
    },
    {
      name: "get_payment_status",
      description:
        "Get the actual information and status of a payment (waiting, confirming, confirmed, sending, partially_paid, finished, failed, refunded, expired).",
      method: "GET",
      path: "/v1/payment/{payment_id}",
      operationId: "getPaymentStatus",
      inputSchema: paymentStatusSchema,
      handler: (input) =>
        run(paymentStatusSchema, input, (parsed) => client.getPaymentStatus(parsed.payment_id)),
    },
    {
      name: "verify_payout",
      description: "Verify a payout using the 2FA verification code (max 10 attempts per payout).",
      method: "POST",
      path: "/v1/payout/{withdrawals-id}/verify",
      operationId: "verifyPayout",
      inputSchema: verifyPayoutSchema,
      handler: (input) =>
        run(verifyPayoutSchema, input, (parsed) =>
          client.verifyPayout(parsed.withdrawalsId, { verification_code: parsed.verification_code })
        ),
    },
    {
      name: "get_sub_partners",
      description: "Return the entire list of sub-partners of the account, with pagination and ordering.",
      method: "GET",
      path: "/v1/sub-partner",
      operationId: "getSubPartners",
      inputSchema: subPartnersSchema,
      handler: (input) => run(subPartnersSchema, input, (parsed) => client.getSubPartners(parsed)),
    },
    {
      name: "get_sub_partner_balance",
      description: "Get the balances (amount and pending amount per currency) of one sub-partner.",
      method: "GET",
      path: "/v1/sub-partner/balance/{id}",
      operationId: "getSubPartnerBalance",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, (parsed) => client.getSubPartnerBalance(parsed.id)),
    },
    {
      name: "get_transfer",
      description: "Get the actual information about a single sub-partner transfer by its id.",
      method: "GET",
      path: "/v1/sub-partner/transfer/{id}",
      operationId: "getTransfer",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (parsed) => client.getTransfer(parsed.id)),
    },
    {
      name: "get_all_transfers",
      description: "Return the entire list of transfers created by the sub-partners.",
      method: "GET",
      path: "/v1/sub-partner/transfers",
      operationId: "getAllTransfers",
      inputSchema: transfersSchema,
      handler: (input) => run(transfersSchema, input, (parsed) => client.getAllTransfers(parsed)),
    },
    {
      name: "get_many_recurring_payments",
      description:
        "List recurring payments filtered by payment status and/or payment plan id.",
      method: "GET",
      path: "/v1/subscriptions",
      operationId: "getManyRecurringPayments",
      inputSchema: subscriptionsSchema,
      handler: (input) =>
        run(subscriptionsSchema, input, (parsed) => client.getManyRecurringPayments(parsed)),
    },
    {
      name: "get_many_plans",
      description: "Obtain information about all the recurring payment plans created by the account.",
      method: "GET",
      path: "/v1/subscriptions/plans",
      operationId: "getManyPlans",
      inputSchema: planListSchema,
      handler: (input) => run(planListSchema, input, (parsed) => client.getManyPlans(parsed)),
    },
    {
      name: "get_one_plan",
      description: "Obtain information about a single recurring payment plan by its id.",
      method: "GET",
      path: "/v1/subscriptions/plans/{plan-id}",
      operationId: "getOnePlan",
      inputSchema: planIdSchema,
      handler: (input) => run(planIdSchema, input, (parsed) => client.getOnePlan(parsed.planId)),
    },
    {
      name: "update_plan",
      description:
        "Update an existing payment plan. Changes do not affect already paid subscriptions but apply to the next payment.",
      method: "PATCH",
      path: "/v1/subscriptions/plans/{plan-id}",
      operationId: "updatePlan",
      inputSchema: updatePlanSchema,
      handler: (input) =>
        run(updatePlanSchema, input, (parsed) => {
          const body: { amount?: number; currency?: string; interval_day?: number; title?: string } = {};
          if (parsed.amount !== undefined) body.amount = parsed.amount;
          if (parsed.currency !== undefined) body.currency = parsed.currency;
          if (parsed.interval_day !== undefined) body.interval_day = parsed.interval_day;
          if (parsed.title !== undefined) body.title = parsed.title;
          return client.updatePlan(parsed.planId, body);
        }),
    },
    {
      name: "delete_recurring_payment",
      description: "Completely remove a particular payment from a recurring payment plan.",
      method: "DELETE",
      path: "/v1/subscriptions/{sub_id}",
      operationId: "deleteRecurringPayment",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, (parsed) => client.deleteRecurringPayment(parsed.subId)),
    },
    {
      name: "get_one_recurring_payment",
      description:
        "Get information about a particular recurring payment by its id (WAITING_PAY, PAID, PARTIALLY_PAID, EXPIRED).",
      method: "GET",
      path: "/v1/subscriptions/{sub_id}",
      operationId: "getOneRecurringPayment",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, (parsed) => client.getOneRecurringPayment(parsed.subId)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NowPaymentsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NowPaymentsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NowPaymentsClient());

export type { ClientOptions };
