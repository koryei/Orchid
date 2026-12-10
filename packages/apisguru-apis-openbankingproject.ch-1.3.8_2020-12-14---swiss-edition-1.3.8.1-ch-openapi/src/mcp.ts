import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type HeaderMap,
  type PaymentProduct,
  type PaymentService,
  type QueryValue,
  type RequestOptions,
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

/** A semantic MCP tool bound to exactly one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Swiss NextGen API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openbankingproject.ch-1.3.8_2020-12-14---swiss-edition-1.3.8.1-ch-openapi";
const SERVER_VERSION = "0.1.0";

const headersField = z
  .record(z.string())
  .optional()
  .describe("Extra HTTP headers such as X-Request-ID, Consent-ID or PSU-IP-Address");
const queryField = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Query string parameters such as withBalance, bookingStatus or dateFrom");
const bodyField = z.unknown().optional().describe("JSON request body sent with the call");

const accountIdSchema = z.string().min(1).describe("Account resource id taken from the account list");
const transactionIdSchema = z.string().min(1).describe("Transaction id taken from the transaction list");
const consentIdSchema = z.string().min(1).describe("Consent id returned by the consent creation call");
const authorisationIdSchema = z.string().min(1).describe("Authorisation sub-resource id");
const basketIdSchema = z.string().min(1).describe("Signing basket id");
const paymentIdSchema = z.string().min(1).describe("Payment initiation id");
const paymentServiceSchema = z
  .enum(["payments", "bulk-payments", "periodic-payments"])
  .describe("Payment service family addressed by the call");
const paymentProductSchema = z
  .enum([
    "domestic-swiss-credit-transfers-isr",
    "domestic-swiss-credit-transfers",
    "domestic-swiss-credit-transfers-qr",
    "domestic-swiss-foreign-credit-transfers",
    "swiss-sepa-credit-transfers",
    "swiss-cross-border-credit-transfers",
    "pain.001-sepa-credit-transfers",
    "pain.001-cross-border-credit-transfers",
    "pain.001-swiss-six-credit-transfers",
  ])
  .describe("Swiss payment product, e.g. swiss-sepa-credit-transfers");

interface RequestFields {
  headers?: HeaderMap;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

function requestOptions(input: RequestFields): RequestOptions {
  return { headers: input.headers, query: input.query, body: input.body };
}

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

async function runTool<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return { content: [{ type: "text", text: `Invalid input (${detail})` }], isError: true };
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly invoke: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tool = <Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool => ({
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input: unknown) =>
      runTool(config.inputSchema, input, (parsed) => config.invoke(client, parsed)),
  });

  const paymentFields = {
    paymentService: paymentServiceSchema,
    paymentProduct: paymentProductSchema,
    paymentId: paymentIdSchema,
    headers: headersField,
    query: queryField,
    body: bodyField,
  };
  const paymentSchema = z.object(paymentFields).strict();
  const paymentMinusBody = z
    .object({
      paymentService: paymentServiceSchema,
      paymentProduct: paymentProductSchema,
      paymentId: paymentIdSchema,
      headers: headersField,
      query: queryField,
    })
    .strict();
  const paymentAuthorisationSchema = z
    .object({ ...paymentFields, authorisationId: authorisationIdSchema })
    .strict();
  const paymentInitiationSchema = z
    .object({
      paymentService: paymentServiceSchema,
      paymentProduct: paymentProductSchema,
      headers: headersField,
      query: queryField,
      body: bodyField,
    })
    .strict();

  const accountSchema = z
    .object({ accountId: accountIdSchema, headers: headersField, query: queryField })
    .strict();
  const consentSchema = z
    .object({ consentId: consentIdSchema, headers: headersField, query: queryField, body: bodyField })
    .strict();
  const consentNoBodySchema = z
    .object({ consentId: consentIdSchema, headers: headersField, query: queryField })
    .strict();
  const consentAuthorisationSchema = z
    .object({
      consentId: consentIdSchema,
      authorisationId: authorisationIdSchema,
      headers: headersField,
      query: queryField,
      body: bodyField,
    })
    .strict();
  const basketSchema = z.object({ basketId: basketIdSchema, headers: headersField, query: queryField }).strict();
  const basketAuthorisationSchema = z
    .object({
      basketId: basketIdSchema,
      authorisationId: authorisationIdSchema,
      headers: headersField,
      query: queryField,
      body: bodyField,
    })
    .strict();
  const fundsSchema = z.object({ headers: headersField, query: queryField, body: bodyField }).strict();
  const basketCreateSchema = z.object({ headers: headersField, query: queryField, body: bodyField }).strict();

  const tools: McpTool[] = [
    tool({
      name: "get_account_list",
      description: "Read the list of payment accounts (and optional balances) granted by a consent.",
      method: "GET",
      path: "/v1/accounts",
      operationId: "getAccountList",
      inputSchema: z.object({ headers: headersField, query: queryField }).strict(),
      invoke: (c, input) => c.getAccountList(requestOptions(input)),
    }),
    tool({
      name: "read_account_details",
      description: "Read details (and optional balance information) of a single account.",
      method: "GET",
      path: "/v1/accounts/{account-id}",
      operationId: "readAccountDetails",
      inputSchema: accountSchema,
      invoke: (c, input) => c.readAccountDetails({ accountId: input.accountId }, requestOptions(input)),
    }),
    tool({
      name: "get_balances",
      description: "Read the balances of an account addressed by its resource id.",
      method: "GET",
      path: "/v1/accounts/{account-id}/balances",
      operationId: "getBalances",
      inputSchema: accountSchema,
      invoke: (c, input) => c.getBalances({ accountId: input.accountId }, requestOptions(input)),
    }),
    tool({
      name: "get_transaction_list",
      description: "Read a transaction report or list for an account, optionally filtered by dates.",
      method: "GET",
      path: "/v1/accounts/{account-id}/transactions",
      operationId: "getTransactionList",
      inputSchema: accountSchema,
      invoke: (c, input) => c.getTransactionList({ accountId: input.accountId }, requestOptions(input)),
    }),
    tool({
      name: "get_transaction_details",
      description: "Read the details of one transaction of an account.",
      method: "GET",
      path: "/v1/accounts/{account-id}/transactions/{transactionId}",
      operationId: "getTransactionDetails",
      inputSchema: z
        .object({
          accountId: accountIdSchema,
          transactionId: transactionIdSchema,
          headers: headersField,
          query: queryField,
        })
        .strict(),
      invoke: (c, input) =>
        c.getTransactionDetails(
          { accountId: input.accountId, transactionId: input.transactionId },
          requestOptions(input)
        ),
    }),
    tool({
      name: "create_consent",
      description: "Create an account information consent resource for a PSU.",
      method: "POST",
      path: "/v1/consents",
      operationId: "createConsent",
      inputSchema: z.object({ headers: headersField, query: queryField, body: bodyField }).strict(),
      invoke: (c, input) => c.createConsent(requestOptions(input)),
    }),
    tool({
      name: "delete_consent",
      description: "Delete an account information consent object.",
      method: "DELETE",
      path: "/v1/consents/{consentId}",
      operationId: "deleteConsent",
      inputSchema: consentNoBodySchema,
      invoke: (c, input) => c.deleteConsent(input.consentId, requestOptions(input)),
    }),
    tool({
      name: "get_consent_information",
      description: "Read the content of an account information consent object.",
      method: "GET",
      path: "/v1/consents/{consentId}",
      operationId: "getConsentInformation",
      inputSchema: consentNoBodySchema,
      invoke: (c, input) => c.getConsentInformation(input.consentId, requestOptions(input)),
    }),
    tool({
      name: "get_consent_authorisation",
      description: "List the authorisation sub-resource ids generated for a consent.",
      method: "GET",
      path: "/v1/consents/{consentId}/authorisations",
      operationId: "getConsentAuthorisation",
      inputSchema: consentNoBodySchema,
      invoke: (c, input) => c.getConsentAuthorisation(input.consentId, requestOptions(input)),
    }),
    tool({
      name: "start_consent_authorisation",
      description: "Create an authorisation sub-resource and start the consent authorisation process.",
      method: "POST",
      path: "/v1/consents/{consentId}/authorisations",
      operationId: "startConsentAuthorisation",
      inputSchema: consentSchema,
      invoke: (c, input) => c.startConsentAuthorisation(input.consentId, requestOptions(input)),
    }),
    tool({
      name: "get_consent_sca_status",
      description: "Read the SCA status of a consent authorisation sub-resource.",
      method: "GET",
      path: "/v1/consents/{consentId}/authorisations/{authorisationId}",
      operationId: "getConsentScaStatus",
      inputSchema: consentAuthorisationSchema.omit({ body: true }).strict(),
      invoke: (c, input) =>
        c.getConsentScaStatus(input.consentId, input.authorisationId, requestOptions(input)),
    }),
    tool({
      name: "update_consents_psu_data",
      description: "Update PSU data (identification, authentication, method selection, SCA) for a consent.",
      method: "PUT",
      path: "/v1/consents/{consentId}/authorisations/{authorisationId}",
      operationId: "updateConsentsPsuData",
      inputSchema: consentAuthorisationSchema,
      invoke: (c, input) =>
        c.updateConsentsPsuData(input.consentId, input.authorisationId, requestOptions(input)),
    }),
    tool({
      name: "get_consent_status",
      description: "Read the status of an account information consent resource.",
      method: "GET",
      path: "/v1/consents/{consentId}/status",
      operationId: "getConsentStatus",
      inputSchema: consentNoBodySchema,
      invoke: (c, input) => c.getConsentStatus(input.consentId, requestOptions(input)),
    }),
    tool({
      name: "check_availability_of_funds",
      description: "Create a confirmation of funds request at the ASPSP.",
      method: "POST",
      path: "/v1/funds-confirmations",
      operationId: "checkAvailabilityOfFunds",
      inputSchema: fundsSchema,
      invoke: (c, input) => c.checkAvailabilityOfFunds(requestOptions(input)),
    }),
    tool({
      name: "create_signing_basket",
      description: "Create a signing basket resource authorising several transactions with one SCA.",
      method: "POST",
      path: "/v1/signing-baskets",
      operationId: "createSigningBasket",
      inputSchema: basketCreateSchema,
      invoke: (c, input) => c.createSigningBasket(requestOptions(input)),
    }),
    tool({
      name: "delete_signing_basket",
      description: "Delete a signing basket that has not been (partially) authorised yet.",
      method: "DELETE",
      path: "/v1/signing-baskets/{basketId}",
      operationId: "deleteSigningBasket",
      inputSchema: basketSchema,
      invoke: (c, input) => c.deleteSigningBasket(input.basketId, requestOptions(input)),
    }),
    tool({
      name: "get_signing_basket",
      description: "Read the content of a signing basket object.",
      method: "GET",
      path: "/v1/signing-baskets/{basketId}",
      operationId: "getSigningBasket",
      inputSchema: basketSchema,
      invoke: (c, input) => c.getSigningBasket(input.basketId, requestOptions(input)),
    }),
    tool({
      name: "get_signing_basket_authorisation",
      description: "List authorisation sub-resource ids of a signing basket.",
      method: "GET",
      path: "/v1/signing-baskets/{basketId}/authorisations",
      operationId: "getSigningBasketAuthorisation",
      inputSchema: basketSchema,
      invoke: (c, input) => c.getSigningBasketAuthorisation(input.basketId, requestOptions(input)),
    }),
    tool({
      name: "start_signing_basket_authorisation",
      description: "Start the authorisation process of a signing basket.",
      method: "POST",
      path: "/v1/signing-baskets/{basketId}/authorisations",
      operationId: "startSigningBasketAuthorisation",
      inputSchema: basketSchema.extend({ body: bodyField }).strict(),
      invoke: (c, input) => c.startSigningBasketAuthorisation(input.basketId, requestOptions(input)),
    }),
    tool({
      name: "get_signing_basket_sca_status",
      description: "Read the SCA status of a signing basket authorisation sub-resource.",
      method: "GET",
      path: "/v1/signing-baskets/{basketId}/authorisations/{authorisationId}",
      operationId: "getSigningBasketScaStatus",
      inputSchema: basketAuthorisationSchema.omit({ body: true }).strict(),
      invoke: (c, input) =>
        c.getSigningBasketScaStatus(input.basketId, input.authorisationId, requestOptions(input)),
    }),
    tool({
      name: "update_signing_basket_psu_data",
      description: "Update PSU data for a signing basket authorisation.",
      method: "PUT",
      path: "/v1/signing-baskets/{basketId}/authorisations/{authorisationId}",
      operationId: "updateSigningBasketPsuData",
      inputSchema: basketAuthorisationSchema,
      invoke: (c, input) =>
        c.updateSigningBasketPsuData(input.basketId, input.authorisationId, requestOptions(input)),
    }),
    tool({
      name: "get_signing_basket_status",
      description: "Read the status of a signing basket.",
      method: "GET",
      path: "/v1/signing-baskets/{basketId}/status",
      operationId: "getSigningBasketStatus",
      inputSchema: basketSchema,
      invoke: (c, input) => c.getSigningBasketStatus(input.basketId, requestOptions(input)),
    }),
    tool({
      name: "initiate_payment",
      description: "Initiate a payment, bulk payment or periodic payment for a Swiss payment product.",
      method: "POST",
      path: "/v1/{payment-service}/{payment-product}",
      operationId: "initiatePayment",
      inputSchema: paymentInitiationSchema,
      invoke: (c, input) =>
        c.initiatePayment(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "cancel_payment",
      description: "Cancel an addressed payment initiation.",
      method: "DELETE",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}",
      operationId: "cancelPayment",
      inputSchema: paymentMinusBody,
      invoke: (c, input) =>
        c.cancelPayment(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "get_payment_information",
      description: "Read the content of a payment initiation object.",
      method: "GET",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}",
      operationId: "getPaymentInformation",
      inputSchema: paymentMinusBody,
      invoke: (c, input) =>
        c.getPaymentInformation(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "get_payment_initiation_authorisation",
      description: "List the authorisation sub-resources of a payment initiation.",
      method: "GET",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}/authorisations",
      operationId: "getPaymentInitiationAuthorisation",
      inputSchema: paymentMinusBody,
      invoke: (c, input) =>
        c.getPaymentInitiationAuthorisation(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "start_payment_authorisation",
      description: "Create an authorisation sub-resource and start the payment authorisation process.",
      method: "POST",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}/authorisations",
      operationId: "startPaymentAuthorisation",
      inputSchema: paymentSchema,
      invoke: (c, input) =>
        c.startPaymentAuthorisation(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "get_payment_initiation_sca_status",
      description: "Read the SCA status of a payment initiation authorisation sub-resource.",
      method: "GET",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}/authorisations/{authorisationId}",
      operationId: "getPaymentInitiationScaStatus",
      inputSchema: paymentAuthorisationSchema.omit({ body: true }).strict(),
      invoke: (c, input) =>
        c.getPaymentInitiationScaStatus(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
            authorisationId: input.authorisationId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "update_payment_psu_data",
      description: "Update PSU data on a payment authorisation resource.",
      method: "PUT",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}/authorisations/{authorisationId}",
      operationId: "updatePaymentPsuData",
      inputSchema: paymentAuthorisationSchema,
      invoke: (c, input) =>
        c.updatePaymentPsuData(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
            authorisationId: input.authorisationId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "get_payment_initiation_cancellation_authorisation_information",
      description: "List the created cancellation authorisation sub-resources of a payment.",
      method: "GET",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations",
      operationId: "getPaymentInitiationCancellationAuthorisationInformation",
      inputSchema: paymentMinusBody,
      invoke: (c, input) =>
        c.getPaymentInitiationCancellationAuthorisationInformation(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "start_payment_initiation_cancellation_authorisation",
      description: "Start the authorisation process for the cancellation of a payment.",
      method: "POST",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations",
      operationId: "startPaymentInitiationCancellationAuthorisation",
      inputSchema: paymentSchema,
      invoke: (c, input) =>
        c.startPaymentInitiationCancellationAuthorisation(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "get_payment_cancellation_sca_status",
      description: "Read the SCA status of a payment cancellation authorisation.",
      method: "GET",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations/{authorisationId}",
      operationId: "getPaymentCancellationScaStatus",
      inputSchema: paymentAuthorisationSchema.omit({ body: true }).strict(),
      invoke: (c, input) =>
        c.getPaymentCancellationScaStatus(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
            authorisationId: input.authorisationId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "update_payment_cancellation_psu_data",
      description: "Update PSU data on a payment cancellation authorisation resource.",
      method: "PUT",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations/{authorisationId}",
      operationId: "updatePaymentCancellationPsuData",
      inputSchema: paymentAuthorisationSchema,
      invoke: (c, input) =>
        c.updatePaymentCancellationPsuData(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
            authorisationId: input.authorisationId,
          },
          requestOptions(input)
        ),
    }),
    tool({
      name: "get_payment_initiation_status",
      description: "Check the transaction status of a payment initiation.",
      method: "GET",
      path: "/v1/{payment-service}/{payment-product}/{paymentId}/status",
      operationId: "getPaymentInitiationStatus",
      inputSchema: paymentMinusBody,
      invoke: (c, input) =>
        c.getPaymentInitiationStatus(
          {
            paymentService: input.paymentService as PaymentService,
            paymentProduct: input.paymentProduct as PaymentProduct,
            paymentId: input.paymentId,
          },
          requestOptions(input)
        ),
    }),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
