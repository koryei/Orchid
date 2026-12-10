import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type HealthResponse,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Payments Initiation Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly {
    name: string;
    description: string;
    inputSchema: z.ZodTypeAny;
  }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mastercard.com-open-banking-connect-pis-1.16.0-swagger";
const SERVER_VERSION = "1.16.0";

const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const xRequestIdSchema = z
  .string()
  .regex(UUID_PATTERN, "must be a UUID")
  .describe("Request id given by the client");

const aspspIdSchema = z
  .string()
  .regex(UUID_PATTERN, "must be a UUID")
  .describe("Identification of the ASPSP");

const merchantSchema = z
  .object({
    id: z.string().min(1).max(256).describe("Merchant id"),
    name: z.string().min(1).max(256).describe("Merchant name"),
  })
  .strict();

const flagsSchema = z
  .array(z.enum(["Return.Raw.Consent"]))
  .describe("Flags influencing the behaviour or returned data");

const tppRedirectUriSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Call back uri");

const consentIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Consent identification");

const paymentIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Payment identification");

const authorizationSchema = z
  .string()
  .min(1)
  .max(5000)
  .describe("Authorization query / data received after the PSU authorized the consent");

const accountIdentificationSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Account identification");

const amountSchema = z
  .object({
    amount: z.number().positive().describe("Amount value"),
    currency: z.string().describe("Currency code"),
  })
  .strict();

const requestInfoBase = {
  aspspId: aspspIdSchema,
  xRequestId: xRequestIdSchema,
  merchant: merchantSchema.optional(),
};

const aspspsSchema = z
  .object({
    country: z.string().regex(/^[A-Z]{2}$/, "ISO 3166 alpha-2 code").optional(),
    id: z.string().regex(UUID_PATTERN, "must be a UUID").optional(),
    name: z.string().min(1).max(256).optional(),
    returnAdditionalData: z.array(z.enum(["capabilities", "logo"])).optional(),
    requestInfo: z.object({ xRequestId: xRequestIdSchema }).strict(),
  })
  .strict();

const consentsRawSchema = z
  .object({
    requestInfo: z
      .object({
        ...requestInfoBase,
        consentId: consentIdSchema,
      })
      .strict(),
  })
  .strict();

const crossBorderConsentsSchema = z
  .object({
    payments: z
      .object({
        creditorAccount: z
          .object({
            identification: accountIdentificationSchema,
            schemeName: z.enum(["IBAN", "SortCodeAccountNumber"]),
          })
          .strict(),
        creditorAddress: z
          .object({
            buildingNumber: z.string().min(1).max(256).optional(),
            city: z.string().min(1).max(256).optional(),
            country: z.string().regex(/^[A-Z]{2}$/).optional(),
            countrySubDivision: z.string().min(1).max(256).optional(),
            postalCode: z.string().min(1).max(256).optional(),
            street: z.string().min(1).max(70).optional(),
          })
          .strict()
          .optional(),
        creditorAgent: z
          .object({ identification: z.string().min(1).max(256), schemeName: z.enum(["BIC"]) })
          .strict(),
        creditorName: z.string().min(1).max(256).describe("Bank name"),
        debtorAccount: z
          .object({
            identification: accountIdentificationSchema,
            schemeName: z.enum(["IBAN", "SortCodeAccountNumber"]),
          })
          .strict(),
        debtorAddress: z
          .object({
            buildingNumber: z.string().min(1).max(256).optional(),
            city: z.string().min(1).max(256).optional(),
            country: z.string().regex(/^[A-Z]{2}$/).optional(),
            countrySubDivision: z.string().min(1).max(256).optional(),
            postalCode: z.string().min(1).max(256).optional(),
            street: z.string().min(1).max(70).optional(),
          })
          .strict()
          .optional(),
        debtorName: z.string().min(1).max(256).optional(),
        endToEndIdentification: z.string().min(1).max(18),
        instructedAmount: amountSchema,
        instructionIdentification: z.string().min(1).max(256).optional(),
        instructionPriority: z.enum(["Normal", "Urgent"]),
        localInstrument: z.enum(["Swift"]),
        remittanceInformationReference: z.string().min(1).max(256).optional(),
        remittanceInformationUnstructured: z.string().min(1).max(256).optional(),
        requestedExecutionDate: z.string().optional(),
        transferCharges: z.enum(["SEN", "SHA", "BEN"]).optional(),
      })
      .strict(),
    requestInfo: z
      .object({
        ...requestInfoBase,
        tppRedirectURI: tppRedirectUriSchema,
        flags: flagsSchema.optional(),
      })
      .strict(),
  })
  .strict();

const domesticConsentsSchema = z
  .object({
    payments: z
      .object({
        creditorAccount: z
          .object({
            identification: accountIdentificationSchema,
            schemeName: z.enum(["UK.AccountNumber", "PL.AccountNumber"]).optional(),
          })
          .strict(),
        creditorAddress: z
          .object({
            buildingNumber: z.string().min(1).max(256),
            city: z.string().min(1).max(256),
            country: z.string().regex(/^[A-Z]{2}$/),
            countrySubDivision: z.string().min(1).max(256).optional(),
            postalCode: z.string().min(1).max(256),
            street: z.string().min(1).max(70),
          })
          .strict()
          .optional(),
        creditorAgent: z
          .object({
            clearingSystemIdentification: z.enum(["UK.SortCode"]),
            memberIdentification: z.string().min(1).max(256).describe("Sort code"),
          })
          .strict()
          .optional(),
        creditorName: z.string().min(1).max(70),
        debtorAccount: z
          .object({ identification: accountIdentificationSchema })
          .strict()
          .optional(),
        debtorAgent: z.object({ identification: accountIdentificationSchema }).strict().optional(),
        endToEndIdentification: z.string().min(1).max(18),
        instructedAmount: z
          .object({ amount: z.number().positive(), currency: z.enum(["GBP", "PLN"]) })
          .strict(),
        instructionIdentification: z.string().min(1).max(256).optional(),
        instructionPriority: z.enum(["Normal", "Urgent"]).optional(),
        localInstrument: z.enum(["UK.FasterPayments", "PL.Elixir"]),
        remittanceInformationReference: z.string().min(1).max(256).optional(),
        remittanceInformationUnstructured: z.string().min(1).max(140).optional(),
        requestedExecutionDate: z.string().optional(),
        schedule: z
          .object({
            frequency: z.enum(["DAIL", "WEEK", "MNTH", "QUTR", "SEMI", "YEAR"]),
            startDate: z.string(),
            endDate: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
    requestInfo: z
      .object({
        ...requestInfoBase,
        tppRedirectURI: tppRedirectUriSchema,
        flags: flagsSchema.optional(),
      })
      .strict(),
  })
  .strict();

const sepaConsentsSchema = z
  .object({
    payments: z
      .object({
        categoryPurpose: z.enum(["CASH", "CORT", "DVPM", "INTC", "TREA"]).optional(),
        creditorAccount: z.object({ iban: z.string().min(4).max(34) }).strict(),
        creditorAddress: z
          .object({
            buildingNumber: z.string().min(1).max(256).optional(),
            city: z.string().min(1).max(256).optional(),
            country: z.string().regex(/^[A-Z]{2}$/),
            countrySubDivision: z.string().min(1).max(256).optional(),
            postalCode: z.string().min(1).max(256).optional(),
            street: z.string().min(1).max(70).optional(),
          })
          .strict(),
        creditorAgent: z.object({ bicfi: z.string().min(1).max(256) }).strict(),
        creditorName: z.string().min(1).max(70),
        debtorAccount: z.object({ iban: z.string().min(4).max(34) }).strict().optional(),
        debtorAddress: z
          .object({
            buildingNumber: z.string().min(1).max(256).optional(),
            city: z.string().min(1).max(256).optional(),
            country: z.string().regex(/^[A-Z]{2}$/).optional(),
            countrySubDivision: z.string().min(1).max(256).optional(),
            postalCode: z.string().min(1).max(256).optional(),
            street: z.string().min(1).max(70).optional(),
          })
          .strict()
          .optional(),
        debtorAgent: z.object({ bicfi: z.string().min(1).max(256) }).strict().optional(),
        debtorName: z.string().min(1).max(256),
        endToEndIdentification: z.string().min(1).max(18),
        instructedAmount: z
          .object({ amount: z.number().positive(), currency: z.enum(["EUR"]) })
          .strict(),
        instructionPriority: z.enum(["Normal", "Urgent"]),
        localInstrument: z.enum(["SEPA"]),
        remittanceInformationReference: z.string().min(1).max(256).optional(),
        remittanceInformationStructured: z.string().min(1).max(256).optional(),
        remittanceInformationUnstructured: z.string().min(1).max(140).optional(),
        requestedExecutionDate: z.string().optional(),
        schedule: z
          .object({
            frequency: z.enum(["DAIL", "WEEK", "MNTH", "QUTR", "SEMI", "YEAR"]),
            startDate: z.string(),
            endDate: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
    requestInfo: z
      .object({
        ...requestInfoBase,
        tppRedirectURI: tppRedirectUriSchema,
        flags: flagsSchema.optional(),
      })
      .strict(),
  })
  .strict();

function redeemSchema(): z.ZodObject<{
  requestInfo: z.ZodObject<{
    aspspId: typeof aspspIdSchema;
    authorization: typeof authorizationSchema;
    xRequestId: typeof xRequestIdSchema;
    merchant: z.ZodOptional<typeof merchantSchema>;
  }>;
}> {
  return z
    .object({
      requestInfo: z
        .object({
          ...requestInfoBase,
          authorization: authorizationSchema,
        })
        .strict(),
    })
    .strict();
}

function statusSchema(): z.ZodObject<{
  paymentId: typeof paymentIdSchema;
  requestInfo: z.ZodObject<{
    aspspId: typeof aspspIdSchema;
    consentId: typeof consentIdSchema;
    xRequestId: typeof xRequestIdSchema;
    merchant: z.ZodOptional<typeof merchantSchema>;
  }>;
}> {
  return z
    .object({
      paymentId: paymentIdSchema,
      requestInfo: z
        .object({
          ...requestInfoBase,
          consentId: consentIdSchema,
        })
        .strict(),
    })
    .strict();
}

const healthSchema = z.object({}).strict();

function jsonBody(value: object): JsonObject {
  return value as JsonObject;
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

function postTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  name: string,
  description: string,
  path: string,
  operationId: string,
  schema: Schema,
  execute: (input: z.infer<Schema>) => Promise<unknown>
): McpTool {
  return {
    name,
    description,
    method: "POST",
    path,
    operationId,
    inputSchema: schema,
    handler: (input) => run(schema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    postTool(
      client,
      "list_aspsps",
      "List active ASPSPs supported by Open Banking Connect, optionally filtered by id, name or country (POST /payments/aspsps).",
      "/payments/aspsps",
      "postPaymentsAspsps",
      aspspsSchema,
      (input) => client.postAspsps(jsonBody(input))
    ),
    postTool(
      client,
      "get_raw_consent",
      "Extract the original raw consent given by the ASPSP (POST /payments/consents/raw).",
      "/payments/consents/raw",
      "postPaymentsConsentsRaw",
      consentsRawSchema,
      (input) => client.postConsentsRaw(jsonBody(input))
    ),
    postTool(
      client,
      "redeem_cross_border_transfer",
      "Redeem a cross-border credit transfer previously consented by the PSU (POST /payments/cross-border-credit-transfers).",
      "/payments/cross-border-credit-transfers",
      "postPaymentsCrossBorderCreditTransfers",
      redeemSchema(),
      (input) => client.postCrossBorderCreditTransfers(jsonBody(input))
    ),
    postTool(
      client,
      "initiate_cross_border_consent",
      "Request a cross-border payment consent initiation via redirect (POST /payments/cross-border-credit-transfers/consents).",
      "/payments/cross-border-credit-transfers/consents",
      "postPaymentsCrossBorderCreditTransfersConsents",
      crossBorderConsentsSchema,
      (input) => client.postCrossBorderCreditTransfersConsents(jsonBody(input))
    ),
    postTool(
      client,
      "get_cross_border_payment_status",
      "Get the status of a cross-border credit transfer (POST /payments/cross-border-credit-transfers/payment-status).",
      "/payments/cross-border-credit-transfers/payment-status",
      "postPaymentsCrossBorderCreditTransfersPaymentStatus",
      statusSchema(),
      (input) => client.postCrossBorderCreditTransfersPaymentStatus(jsonBody(input))
    ),
    postTool(
      client,
      "redeem_domestic_transfer",
      "Redeem a domestic credit transfer previously consented by the PSU (POST /payments/domestic-credit-transfers).",
      "/payments/domestic-credit-transfers",
      "postPaymentsDomesticCreditTransfers",
      redeemSchema(),
      (input) => client.postDomesticCreditTransfers(jsonBody(input))
    ),
    postTool(
      client,
      "initiate_domestic_consent",
      "Request a domestic payment consent initiation via redirect (POST /payments/domestic-credit-transfers/consents).",
      "/payments/domestic-credit-transfers/consents",
      "postPaymentsDomesticCreditTransfersConsents",
      domesticConsentsSchema,
      (input) => client.postDomesticCreditTransfersConsents(jsonBody(input))
    ),
    postTool(
      client,
      "get_domestic_payment_status",
      "Get the status of a domestic credit transfer (POST /payments/domestic-credit-transfers/payment-status).",
      "/payments/domestic-credit-transfers/payment-status",
      "postPaymentsDomesticCreditTransfersPaymentStatus",
      statusSchema(),
      (input) => client.postDomesticCreditTransfersPaymentStatus(jsonBody(input))
    ),
    {
      name: "get_health",
      description:
        "Return the health status of each connectivity provider (GET /payments/health).",
      method: "GET",
      path: "/payments/health",
      operationId: "getPaymentsHealth",
      inputSchema: healthSchema,
      handler: (input) =>
        run(healthSchema, input, async (): Promise<HealthResponse> => client.getHealth()),
    },
    postTool(
      client,
      "redeem_sepa_transfer",
      "Redeem a SEPA credit transfer previously consented by the PSU (POST /payments/sepa-credit-transfers).",
      "/payments/sepa-credit-transfers",
      "postPaymentsSepaCreditTransfers",
      redeemSchema(),
      (input) => client.postSepaCreditTransfers(jsonBody(input))
    ),
    postTool(
      client,
      "initiate_sepa_consent",
      "Request a SEPA credit transfer consent initiation via redirect (POST /payments/sepa-credit-transfers/consents).",
      "/payments/sepa-credit-transfers/consents",
      "postPaymentsSepaCreditTransfersConsents",
      sepaConsentsSchema,
      (input) => client.postSepaCreditTransfersConsents(jsonBody(input))
    ),
    postTool(
      client,
      "get_sepa_payment_status",
      "Get the status of a SEPA credit transfer (POST /payments/sepa-credit-transfers/payment-status).",
      "/payments/sepa-credit-transfers/payment-status",
      "postPaymentsSepaCreditTransfersPaymentStatus",
      statusSchema(),
      (input) => client.postSepaCreditTransfersPaymentStatus(jsonBody(input))
    ),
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
