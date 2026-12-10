import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the VTEX Payments Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vtex.local-payments-gateway-api-1.0-openapi";
const SERVER_VERSION = "0.0.1";

/** Recursive Zod schema for arbitrary JSON request/response payloads. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

const transactionId = z.string().min(1).describe("Transaction identification");
const affiliationId = z.string().min(1).describe("Affiliation identification");
const ruleId = z.string().min(1).describe("Rule identification");
const paymentId = z.string().min(1).describe("Payment identification");

const transactionPath = z.object({ transactionId }).strict();
const affiliationPath = z.object({ affiliationId }).strict();
const rulePath = z.object({ ruleId }).strict();
const paymentPath = z.object({ transactionId, paymentId }).strict();

const publicPaymentsSchema = z
  .object({
    transactionId,
    orderId: z.string().min(1).describe("Order identification used by the public payment flow"),
    payments: z
      .array(jsonValue)
      .min(1)
      .describe("Payment payload list (currencyCode, fields, installments, paymentSystem, value, ...)"),
  })
  .strict();

const installmentsSchema = z
  .object({
    value: z.number().int().describe("Purchase value used to compute installment options"),
    salesChannel: z.number().int().optional().describe("Sales channel filter"),
    paymentId: z.number().int().optional().describe("Payment system id of the first payment detail"),
    paymentValue: z.number().int().optional().describe("Value of the first payment detail"),
    bin: z.number().int().optional().describe("Credit card BIN of the first payment detail"),
  })
  .strict();

const emptySchema = z.object({}).strict();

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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input) => run(definition.inputSchema, input, definition.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "send_payments_public",
      description:
        "Send payment information for a transaction through the public flow (POST /api/pub/transactions/{transactionId}/payments).",
      method: "POST",
      path: "/api/pub/transactions/{transactionId}/payments",
      operationId: "2.SendPaymentsPublic",
      inputSchema: publicPaymentsSchema,
      execute: (parsed) =>
        client.sendPaymentsPublic(
          { transactionId: parsed.transactionId, orderId: parsed.orderId },
          parsed.payments
        ),
    }),
    defineTool({
      name: "list_affiliations",
      description: "List every affiliation that the payment provider can handle (GET /api/pvt/affiliations).",
      method: "GET",
      path: "/api/pvt/affiliations",
      operationId: "Affiliations",
      inputSchema: emptySchema,
      execute: () => client.getAffiliations(),
    }),
    defineTool({
      name: "insert_affiliation",
      description:
        "Create a new affiliation and return the provider response (POST /api/pvt/affiliations).",
      method: "POST",
      path: "/api/pvt/affiliations",
      operationId: "InsertAffiliation",
      inputSchema: z.object({ affiliation: jsonValue.describe("Affiliation payload") }).strict(),
      execute: (parsed) => client.insertAffiliation(parsed.affiliation),
    }),
    defineTool({
      name: "get_affiliation",
      description:
        "Return the associated data of one affiliation id (GET /api/pvt/affiliations/{affiliationId}).",
      method: "GET",
      path: "/api/pvt/affiliations/{affiliationId}",
      operationId: "AffiliationById",
      inputSchema: affiliationPath,
      execute: (parsed) => client.getAffiliation({ affiliationId: parsed.affiliationId }),
    }),
    defineTool({
      name: "update_affiliation",
      description:
        "Update an existing affiliation (PUT /api/pvt/affiliations/{affiliationId}).",
      method: "PUT",
      path: "/api/pvt/affiliations/{affiliationId}",
      operationId: "UpdateAffiliation",
      inputSchema: z
        .object({ affiliationId, affiliation: jsonValue.describe("Affiliation payload") })
        .strict(),
      execute: (parsed) => client.updateAffiliation({ affiliationId: parsed.affiliationId }, parsed.affiliation),
    }),
    defineTool({
      name: "get_installments",
      description:
        "Return the best installment options for the informed value, sales channel and payment details (GET /api/pvt/installments).",
      method: "GET",
      path: "/api/pvt/installments",
      operationId: "Installmentsoptions",
      inputSchema: installmentsSchema,
      execute: (parsed) =>
        client.getInstallments({
          value: parsed.value,
          salesChannel: parsed.salesChannel,
          paymentId: parsed.paymentId,
          paymentValue: parsed.paymentValue,
          bin: parsed.bin,
        }),
    }),
    defineTool({
      name: "list_available_payment_methods",
      description:
        "List the enabled payment methods shown to the final user (GET /api/pvt/merchants/payment-systems).",
      method: "GET",
      path: "/api/pvt/merchants/payment-systems",
      operationId: "AvailablePaymentMethods",
      inputSchema: emptySchema,
      execute: () => client.getAvailablePaymentMethods(),
    }),
    defineTool({
      name: "list_rules",
      description: "List every rule condition handled by the provider (GET /api/pvt/rules).",
      method: "GET",
      path: "/api/pvt/rules",
      operationId: "Rules",
      inputSchema: emptySchema,
      execute: () => client.getRules(),
    }),
    defineTool({
      name: "insert_rule",
      description: "Create a new payment rule (POST /api/pvt/rules).",
      method: "POST",
      path: "/api/pvt/rules",
      operationId: "InsertRule",
      inputSchema: z.object({ rule: jsonValue.describe("Rule payload") }).strict(),
      execute: (parsed) => client.insertRule(parsed.rule),
    }),
    defineTool({
      name: "delete_rule",
      description: "Delete one rule by id (DELETE /api/pvt/rules/{ruleId}).",
      method: "DELETE",
      path: "/api/pvt/rules/{ruleId}",
      operationId: "Rule",
      inputSchema: rulePath,
      execute: (parsed) => client.deleteRule({ ruleId: parsed.ruleId }),
    }),
    defineTool({
      name: "get_rule",
      description: "Return one rule by id (GET /api/pvt/rules/{ruleId}).",
      method: "GET",
      path: "/api/pvt/rules/{ruleId}",
      operationId: "RuleById",
      inputSchema: rulePath,
      execute: (parsed) => client.getRule({ ruleId: parsed.ruleId }),
    }),
    defineTool({
      name: "update_rule",
      description: "Update one rule by id (PUT /api/pvt/rules/{ruleId}).",
      method: "PUT",
      path: "/api/pvt/rules/{ruleId}",
      operationId: "PutRuleById",
      inputSchema: z.object({ ruleId, rule: jsonValue.describe("Rule payload") }).strict(),
      execute: (parsed) => client.updateRule({ ruleId: parsed.ruleId }, parsed.rule),
    }),
    defineTool({
      name: "start_transaction",
      description: "Start a new transaction, the first step of the payment flow (POST /api/pvt/transactions).",
      method: "POST",
      path: "/api/pvt/transactions",
      operationId: "1.Createanewtransaction",
      inputSchema: z
        .object({
          transaction: jsonValue.describe("Transaction payload (value, referenceId, channel, salesChannel, urn)"),
        })
        .strict(),
      execute: (parsed) => client.startTransaction(parsed.transaction),
    }),
    defineTool({
      name: "get_transaction",
      description: "Return the details of one transaction (GET /api/pvt/transactions/{transactionId}).",
      method: "GET",
      path: "/api/pvt/transactions/{transactionId}",
      operationId: "TransactionDetails",
      inputSchema: transactionPath,
      execute: (parsed) => client.getTransaction({ transactionId: parsed.transactionId }),
    }),
    defineTool({
      name: "send_additional_data",
      description:
        "Send additional transaction data such as cart, client profile and shipping address (POST /api/pvt/transactions/{transactionId}/additional-data).",
      method: "POST",
      path: "/api/pvt/transactions/{transactionId}/additional-data",
      operationId: "3.SendAdditionalData",
      inputSchema: z
        .object({
          transactionId,
          data: z
            .array(z.object({ name: z.string().min(1), value: z.string() }).strict())
            .min(1)
            .describe("Additional data entries with a name and a value"),
        })
        .strict(),
      execute: (parsed) =>
        client.sendAdditionalData({ transactionId: parsed.transactionId }, parsed.data),
    }),
    defineTool({
      name: "do_authorization",
      description:
        "Authorize the transaction created by the previous steps (POST /api/pvt/transactions/{transactionId}/authorization-request).",
      method: "POST",
      path: "/api/pvt/transactions/{transactionId}/authorization-request",
      operationId: "4.Doauthorization",
      inputSchema: z
        .object({
          transactionId,
          authorization: jsonValue.describe("Authorization payload (transactionId, softDescriptor, prepareForRecurrency)"),
        })
        .strict(),
      execute: (parsed) =>
        client.doAuthorization({ transactionId: parsed.transactionId }, parsed.authorization),
    }),
    defineTool({
      name: "cancel_transaction",
      description:
        "Cancel a transaction that was approved but not settled (POST /api/pvt/transactions/{transactionId}/cancellation-request).",
      method: "POST",
      path: "/api/pvt/transactions/{transactionId}/cancellation-request",
      operationId: "Cancelthetransaction",
      inputSchema: z
        .object({
          transactionId,
          cancellation: jsonValue.describe("Cancellation payload (value, optional minicart)"),
        })
        .strict(),
      execute: (parsed) =>
        client.cancelTransaction({ transactionId: parsed.transactionId }, parsed.cancellation),
    }),
    defineTool({
      name: "send_payments_with_saved_credit_card",
      description:
        "Send payments using a saved credit card, the second step of the private flow (POST /api/pvt/transactions/{transactionId}/payments).",
      method: "POST",
      path: "/api/pvt/transactions/{transactionId}/payments",
      operationId: "2.SendPaymentsWithSavedCreditCard",
      inputSchema: z.object({ transactionId, payments: z.array(jsonValue).min(1) }).strict(),
      execute: (parsed) =>
        client.sendPaymentsWithSavedCreditCard({ transactionId: parsed.transactionId }, parsed.payments),
    }),
    defineTool({
      name: "get_payment",
      description:
        "Return the details of one payment of a transaction (GET /api/pvt/transactions/{transactionId}/payments/{paymentId}).",
      method: "GET",
      path: "/api/pvt/transactions/{transactionId}/payments/{paymentId}",
      operationId: "PaymentDetails",
      inputSchema: paymentPath,
      execute: (parsed) => client.getPayment({ transactionId: parsed.transactionId, paymentId: parsed.paymentId }),
    }),
    defineTool({
      name: "refund_transaction",
      description:
        "Refund the settled value of a transaction (POST /api/pvt/transactions/{transactionId}/refunding-request).",
      method: "POST",
      path: "/api/pvt/transactions/{transactionId}/refunding-request",
      operationId: "Refundthetransaction",
      inputSchema: z
        .object({ transactionId, refund: jsonValue.describe("Refund payload (value, optional minicart)") })
        .strict(),
      execute: (parsed) => client.refundTransaction({ transactionId: parsed.transactionId }, parsed.refund),
    }),
    defineTool({
      name: "settle_transaction",
      description:
        "Settle the value of a transaction (POST /api/pvt/transactions/{transactionId}/settlement-request).",
      method: "POST",
      path: "/api/pvt/transactions/{transactionId}/settlement-request",
      operationId: "Settlethetransaction",
      inputSchema: z.object({ transactionId, value: z.number().int().describe("Value to settle") }).strict(),
      execute: (parsed) =>
        client.settleTransaction({ transactionId: parsed.transactionId }, { value: parsed.value }),
    }),
    defineTool({
      name: "get_transaction_settlements",
      description:
        "Return the settlement details of one transaction (GET /api/pvt/transactions/{transactionId}/settlements).",
      method: "GET",
      path: "/api/pvt/transactions/{transactionId}/settlements",
      operationId: "TransactionSettlementDetails",
      inputSchema: transactionPath,
      execute: (parsed) => client.getTransactionSettlements({ transactionId: parsed.transactionId }),
    }),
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

export type { ClientOptions };
