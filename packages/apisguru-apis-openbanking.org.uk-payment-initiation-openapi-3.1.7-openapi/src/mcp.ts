import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type FapiHeaders, type JsonValue } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Payment Initiation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi";
const SERVER_VERSION = "3.1.7";

const HEADER_FIELDS = [
  "authorization",
  "xFapiAuthDate",
  "xFapiCustomerIpAddress",
  "xFapiInteractionId",
  "xCustomerUserAgent",
  "xIdempotencyKey",
  "xJwsSignature",
] as const;

const headerShape: Record<string, z.ZodTypeAny> = {
  authorization: z.string().min(1).optional().describe("OAuth2 bearer token (Authorization header)"),
  xFapiAuthDate: z
    .string()
    .min(1)
    .optional()
    .describe("RFC 7231 full date of the PSU's last login, e.g. Sun, 10 Sep 2017 19:43:31 UTC"),
  xFapiCustomerIpAddress: z.string().min(1).optional().describe("IP address of the PSU"),
  xFapiInteractionId: z.string().min(1).optional().describe("RFC4122 correlation id"),
  xCustomerUserAgent: z.string().min(1).optional().describe("User agent the PSU is using"),
  xIdempotencyKey: z.string().min(1).max(40).optional().describe("Idempotency key, valid for 24 hours"),
  xJwsSignature: z.string().min(1).optional().describe("Detached JWS signature of the payload"),
};

type ToolArgs = {
  readonly id: string;
  readonly body: JsonValue;
  readonly headers: FapiHeaders;
};

type ToolRun = (client: OrchidClient, args: ToolArgs) => Promise<JsonValue>;

interface ToolDescriptor {
  readonly name: string;
  readonly summary: string;
  readonly method: "GET" | "POST";
  readonly path: string;
  readonly operationId: string;
  readonly pathParam?: string;
  readonly hasBody?: boolean;
  readonly run: ToolRun;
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

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function requiredString(input: Record<string, unknown>, key: string): string {
  const value = input[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing or invalid "${key}"`);
  }
  return value;
}

function toJson(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => toJson(entry));
  }
  if (typeof value === "object") {
    const out: Record<string, JsonValue> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = toJson(entry);
    }
    return out;
  }
  return null;
}

function pickHeaders(input: Record<string, unknown>): FapiHeaders {
  const headers: { -readonly [K in keyof FapiHeaders]: FapiHeaders[K] } = {};
  for (const key of HEADER_FIELDS) {
    const value = input[key];
    if (typeof value === "string" && value.length > 0) {
      headers[key] = value;
    }
  }
  return headers;
}

function schemaFor(pathParam: string | undefined, hasBody: boolean): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { ...headerShape };
  if (pathParam) {
    shape[pathParam] = z.string().min(1).describe(`${pathParam} path parameter`);
  }
  if (hasBody) {
    shape.body = z.record(z.unknown()).describe("JSON request payload");
  }
  return z.object(shape).strict();
}

const DESCRIPTORS: readonly ToolDescriptor[] = [
  { name: "create_domestic_payment_consent", summary: "Create a domestic payment consent", method: "POST", path: "/domestic-payment-consents", operationId: "CreateDomesticPaymentConsents", hasBody: true, run: (c, a) => c.createDomesticPaymentConsent(a.body, a.headers) },
  { name: "get_domestic_payment_consent", summary: "Read a domestic payment consent", method: "GET", path: "/domestic-payment-consents/{ConsentId}", operationId: "GetDomesticPaymentConsentsConsentId", pathParam: "ConsentId", run: (c, a) => c.getDomesticPaymentConsent(a.id, a.headers) },
  { name: "get_domestic_payment_consent_funds_confirmation", summary: "Check funds availability for a domestic payment consent", method: "GET", path: "/domestic-payment-consents/{ConsentId}/funds-confirmation", operationId: "GetDomesticPaymentConsentsConsentIdFundsConfirmation", pathParam: "ConsentId", run: (c, a) => c.getDomesticPaymentConsentFundsConfirmation(a.id, a.headers) },
  { name: "create_domestic_payment", summary: "Create a domestic payment", method: "POST", path: "/domestic-payments", operationId: "CreateDomesticPayments", hasBody: true, run: (c, a) => c.createDomesticPayment(a.body, a.headers) },
  { name: "get_domestic_payment", summary: "Read a domestic payment", method: "GET", path: "/domestic-payments/{DomesticPaymentId}", operationId: "GetDomesticPaymentsDomesticPaymentId", pathParam: "DomesticPaymentId", run: (c, a) => c.getDomesticPayment(a.id, a.headers) },
  { name: "get_domestic_payment_details", summary: "Read the payment details of a domestic payment", method: "GET", path: "/domestic-payments/{DomesticPaymentId}/payment-details", operationId: "GetDomesticPaymentsDomesticPaymentIdPaymentDetails", pathParam: "DomesticPaymentId", run: (c, a) => c.getDomesticPaymentDetails(a.id, a.headers) },
  { name: "create_domestic_scheduled_payment_consent", summary: "Create a domestic scheduled payment consent", method: "POST", path: "/domestic-scheduled-payment-consents", operationId: "CreateDomesticScheduledPaymentConsents", hasBody: true, run: (c, a) => c.createDomesticScheduledPaymentConsent(a.body, a.headers) },
  { name: "get_domestic_scheduled_payment_consent", summary: "Read a domestic scheduled payment consent", method: "GET", path: "/domestic-scheduled-payment-consents/{ConsentId}", operationId: "GetDomesticScheduledPaymentConsentsConsentId", pathParam: "ConsentId", run: (c, a) => c.getDomesticScheduledPaymentConsent(a.id, a.headers) },
  { name: "create_domestic_scheduled_payment", summary: "Create a domestic scheduled payment", method: "POST", path: "/domestic-scheduled-payments", operationId: "CreateDomesticScheduledPayments", hasBody: true, run: (c, a) => c.createDomesticScheduledPayment(a.body, a.headers) },
  { name: "get_domestic_scheduled_payment", summary: "Read a domestic scheduled payment", method: "GET", path: "/domestic-scheduled-payments/{DomesticScheduledPaymentId}", operationId: "GetDomesticScheduledPaymentsDomesticScheduledPaymentId", pathParam: "DomesticScheduledPaymentId", run: (c, a) => c.getDomesticScheduledPayment(a.id, a.headers) },
  { name: "get_domestic_scheduled_payment_details", summary: "Read the payment details of a domestic scheduled payment", method: "GET", path: "/domestic-scheduled-payments/{DomesticScheduledPaymentId}/payment-details", operationId: "GetDomesticScheduledPaymentsDomesticScheduledPaymentIdPaymentDetails", pathParam: "DomesticScheduledPaymentId", run: (c, a) => c.getDomesticScheduledPaymentDetails(a.id, a.headers) },
  { name: "create_domestic_standing_order_consent", summary: "Create a domestic standing order consent", method: "POST", path: "/domestic-standing-order-consents", operationId: "CreateDomesticStandingOrderConsents", hasBody: true, run: (c, a) => c.createDomesticStandingOrderConsent(a.body, a.headers) },
  { name: "get_domestic_standing_order_consent", summary: "Read a domestic standing order consent", method: "GET", path: "/domestic-standing-order-consents/{ConsentId}", operationId: "GetDomesticStandingOrderConsentsConsentId", pathParam: "ConsentId", run: (c, a) => c.getDomesticStandingOrderConsent(a.id, a.headers) },
  { name: "create_domestic_standing_order", summary: "Create a domestic standing order", method: "POST", path: "/domestic-standing-orders", operationId: "CreateDomesticStandingOrders", hasBody: true, run: (c, a) => c.createDomesticStandingOrder(a.body, a.headers) },
  { name: "get_domestic_standing_order", summary: "Read a domestic standing order", method: "GET", path: "/domestic-standing-orders/{DomesticStandingOrderId}", operationId: "GetDomesticStandingOrdersDomesticStandingOrderId", pathParam: "DomesticStandingOrderId", run: (c, a) => c.getDomesticStandingOrder(a.id, a.headers) },
  { name: "get_domestic_standing_order_details", summary: "Read the payment details of a domestic standing order", method: "GET", path: "/domestic-standing-orders/{DomesticStandingOrderId}/payment-details", operationId: "GetDomesticStandingOrdersDomesticStandingOrderIdPaymentDetails", pathParam: "DomesticStandingOrderId", run: (c, a) => c.getDomesticStandingOrderDetails(a.id, a.headers) },
  { name: "create_file_payment_consent", summary: "Create a file payment consent", method: "POST", path: "/file-payment-consents", operationId: "CreateFilePaymentConsents", hasBody: true, run: (c, a) => c.createFilePaymentConsent(a.body, a.headers) },
  { name: "get_file_payment_consent", summary: "Read a file payment consent", method: "GET", path: "/file-payment-consents/{ConsentId}", operationId: "GetFilePaymentConsentsConsentId", pathParam: "ConsentId", run: (c, a) => c.getFilePaymentConsent(a.id, a.headers) },
  { name: "get_file_payment_consent_file", summary: "Read the file attached to a file payment consent", method: "GET", path: "/file-payment-consents/{ConsentId}/file", operationId: "GetFilePaymentConsentsConsentIdFile", pathParam: "ConsentId", run: (c, a) => c.getFilePaymentConsentFile(a.id, a.headers) },
  { name: "create_file_payment_consent_file", summary: "Upload the file for a file payment consent", method: "POST", path: "/file-payment-consents/{ConsentId}/file", operationId: "CreateFilePaymentConsentsConsentIdFile", pathParam: "ConsentId", hasBody: true, run: (c, a) => c.uploadFilePaymentConsentFile(a.id, a.body, a.headers) },
  { name: "create_file_payment", summary: "Create a file payment", method: "POST", path: "/file-payments", operationId: "CreateFilePayments", hasBody: true, run: (c, a) => c.createFilePayment(a.body, a.headers) },
  { name: "get_file_payment", summary: "Read a file payment", method: "GET", path: "/file-payments/{FilePaymentId}", operationId: "GetFilePaymentsFilePaymentId", pathParam: "FilePaymentId", run: (c, a) => c.getFilePayment(a.id, a.headers) },
  { name: "get_file_payment_details", summary: "Read the payment details of a file payment", method: "GET", path: "/file-payments/{FilePaymentId}/payment-details", operationId: "GetFilePaymentsFilePaymentIdPaymentDetails", pathParam: "FilePaymentId", run: (c, a) => c.getFilePaymentDetails(a.id, a.headers) },
  { name: "get_file_payment_report_file", summary: "Read the report file of a file payment", method: "GET", path: "/file-payments/{FilePaymentId}/report-file", operationId: "GetFilePaymentsFilePaymentIdReportFile", pathParam: "FilePaymentId", run: (c, a) => c.getFilePaymentReportFile(a.id, a.headers) },
  { name: "create_international_payment_consent", summary: "Create an international payment consent", method: "POST", path: "/international-payment-consents", operationId: "CreateInternationalPaymentConsents", hasBody: true, run: (c, a) => c.createInternationalPaymentConsent(a.body, a.headers) },
  { name: "get_international_payment_consent", summary: "Read an international payment consent", method: "GET", path: "/international-payment-consents/{ConsentId}", operationId: "GetInternationalPaymentConsentsConsentId", pathParam: "ConsentId", run: (c, a) => c.getInternationalPaymentConsent(a.id, a.headers) },
  { name: "get_international_payment_consent_funds_confirmation", summary: "Check funds availability for an international payment consent", method: "GET", path: "/international-payment-consents/{ConsentId}/funds-confirmation", operationId: "GetInternationalPaymentConsentsConsentIdFundsConfirmation", pathParam: "ConsentId", run: (c, a) => c.getInternationalPaymentConsentFundsConfirmation(a.id, a.headers) },
  { name: "create_international_payment", summary: "Create an international payment", method: "POST", path: "/international-payments", operationId: "CreateInternationalPayments", hasBody: true, run: (c, a) => c.createInternationalPayment(a.body, a.headers) },
  { name: "get_international_payment", summary: "Read an international payment", method: "GET", path: "/international-payments/{InternationalPaymentId}", operationId: "GetInternationalPaymentsInternationalPaymentId", pathParam: "InternationalPaymentId", run: (c, a) => c.getInternationalPayment(a.id, a.headers) },
  { name: "get_international_payment_details", summary: "Read the payment details of an international payment", method: "GET", path: "/international-payments/{InternationalPaymentId}/payment-details", operationId: "GetInternationalPaymentsInternationalPaymentIdPaymentDetails", pathParam: "InternationalPaymentId", run: (c, a) => c.getInternationalPaymentDetails(a.id, a.headers) },
  { name: "create_international_scheduled_payment_consent", summary: "Create an international scheduled payment consent", method: "POST", path: "/international-scheduled-payment-consents", operationId: "CreateInternationalScheduledPaymentConsents", hasBody: true, run: (c, a) => c.createInternationalScheduledPaymentConsent(a.body, a.headers) },
  { name: "get_international_scheduled_payment_consent", summary: "Read an international scheduled payment consent", method: "GET", path: "/international-scheduled-payment-consents/{ConsentId}", operationId: "GetInternationalScheduledPaymentConsentsConsentId", pathParam: "ConsentId", run: (c, a) => c.getInternationalScheduledPaymentConsent(a.id, a.headers) },
  { name: "get_international_scheduled_payment_consent_funds_confirmation", summary: "Check funds availability for an international scheduled payment consent", method: "GET", path: "/international-scheduled-payment-consents/{ConsentId}/funds-confirmation", operationId: "GetInternationalScheduledPaymentConsentsConsentIdFundsConfirmation", pathParam: "ConsentId", run: (c, a) => c.getInternationalScheduledPaymentConsentFundsConfirmation(a.id, a.headers) },
  { name: "create_international_scheduled_payment", summary: "Create an international scheduled payment", method: "POST", path: "/international-scheduled-payments", operationId: "CreateInternationalScheduledPayments", hasBody: true, run: (c, a) => c.createInternationalScheduledPayment(a.body, a.headers) },
  { name: "get_international_scheduled_payment", summary: "Read an international scheduled payment", method: "GET", path: "/international-scheduled-payments/{InternationalScheduledPaymentId}", operationId: "GetInternationalScheduledPaymentsInternationalScheduledPaymentId", pathParam: "InternationalScheduledPaymentId", run: (c, a) => c.getInternationalScheduledPayment(a.id, a.headers) },
  { name: "get_international_scheduled_payment_details", summary: "Read the payment details of an international scheduled payment", method: "GET", path: "/international-scheduled-payments/{InternationalScheduledPaymentId}/payment-details", operationId: "GetInternationalScheduledPaymentsInternationalScheduledPaymentIdPaymentDetails", pathParam: "InternationalScheduledPaymentId", run: (c, a) => c.getInternationalScheduledPaymentDetails(a.id, a.headers) },
  { name: "create_international_standing_order_consent", summary: "Create an international standing order consent", method: "POST", path: "/international-standing-order-consents", operationId: "CreateInternationalStandingOrderConsents", hasBody: true, run: (c, a) => c.createInternationalStandingOrderConsent(a.body, a.headers) },
  { name: "get_international_standing_order_consent", summary: "Read an international standing order consent", method: "GET", path: "/international-standing-order-consents/{ConsentId}", operationId: "GetInternationalStandingOrderConsentsConsentId", pathParam: "ConsentId", run: (c, a) => c.getInternationalStandingOrderConsent(a.id, a.headers) },
  { name: "create_international_standing_order", summary: "Create an international standing order", method: "POST", path: "/international-standing-orders", operationId: "CreateInternationalStandingOrders", hasBody: true, run: (c, a) => c.createInternationalStandingOrder(a.body, a.headers) },
  { name: "get_international_standing_order", summary: "Read an international standing order", method: "GET", path: "/international-standing-orders/{InternationalStandingOrderPaymentId}", operationId: "GetInternationalStandingOrdersInternationalStandingOrderPaymentId", pathParam: "InternationalStandingOrderPaymentId", run: (c, a) => c.getInternationalStandingOrder(a.id, a.headers) },
  { name: "get_international_standing_order_details", summary: "Read the payment details of an international standing order", method: "GET", path: "/international-standing-orders/{InternationalStandingOrderPaymentId}/payment-details", operationId: "GetInternationalStandingOrdersInternationalStandingOrderPaymentIdPaymentDetails", pathParam: "InternationalStandingOrderPaymentId", run: (c, a) => c.getInternationalStandingOrderDetails(a.id, a.headers) },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return DESCRIPTORS.map((descriptor): McpTool => {
    const schema = schemaFor(descriptor.pathParam, descriptor.hasBody === true);
    return {
      name: descriptor.name,
      description: `${descriptor.summary} (${descriptor.method} ${descriptor.path}).`,
      method: descriptor.method,
      path: descriptor.path,
      operationId: descriptor.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
        }
        const data = asRecord(parsed.data);
        try {
          const id = descriptor.pathParam ? requiredString(data, descriptor.pathParam) : "";
          const body = descriptor.hasBody === true ? toJson(data.body ?? {}) : {};
          return textResult(await descriptor.run(client, { id, body, headers: pickHeaders(data) }));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient, options: ClientOptions = {}): McpServer {
  void options;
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
