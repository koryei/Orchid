import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type GatewayRequestOptions,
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

/** Semantic MCP server exposing every operation of the NDHM Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ndhm.gov.in-ndhm-gateway-0.5-openapi";
const SERVER_VERSION = "0.5.0";

const jsonObject = z.record(z.string(), z.unknown());

/** Routing headers accepted by every tool. */
const routingShape = {
  authorization: z.string().min(1).optional().describe("Access token issued by the gateway auth server"),
  cmId: z.string().min(1).optional().describe("Suffix of the consent manager the request is intended for"),
  hipId: z.string().min(1).optional().describe("Health information provider the request is intended for"),
  hiuId: z.string().min(1).optional().describe("Health information user the request is intended for"),
};

/** `requestId` / `timestamp` envelope shared by every gateway payload. */
const envelopeShape = {
  requestId: z.string().min(1).optional().describe("Nonce, unique for each HTTP request"),
  timestamp: z.string().min(1).optional().describe("UTC timestamp in the format YYYY-MM-DDThh:mm:ss.vZ"),
};

/** `resp` / `error` callback envelope returned by the gateway. */
const callbackShape = {
  resp: z
    .object({ requestId: z.string().min(1).describe("The requestId that was passed") })
    .strict()
    .optional()
    .describe("Correlation reference echoed back to the caller"),
  error: z
    .object({ code: z.number().int().optional(), message: z.string().optional() })
    .strict()
    .optional()
    .describe("Gateway error"),
};

/** Payload fields accepted by a tool, keyed by operation id. */
const PAYLOADS: Readonly<Record<string, z.ZodRawShape>> = {
  discoverCareContexts: {
    patient: jsonObject.describe("Patient demographics and verified identifiers"),
    transactionId: z.string().min(1).optional().describe("Correlation id for discovery and subsequent linking"),
  },
  onCareContextsDiscovered: {
    transactionId: z.string().min(1).optional().describe("Correlation id of the original discovery"),
    patient: jsonObject.optional().describe("Matched patient with care contexts"),
    ...callbackShape,
  },
  initConsentRequest: { consent: jsonObject.describe("Consent request details raised by the HIU") },
  onConsentRequestInit: {
    consentRequest: z.object({ id: z.string().min(1) }).strict().optional().describe("Created consent request"),
    ...callbackShape,
  },
  onConsentRequestStatus: {
    consentRequest: z
      .object({
        id: z.string().min(1),
        status: z.enum(["GRANTED", "EXPIRED", "DENIED", "REQUESTED", "REVOKED"]).optional(),
        consentArtefacts: z.array(z.object({ id: z.string().min(1) }).strict()).optional(),
      })
      .strict()
      .optional()
      .describe("Consent request status payload"),
    ...callbackShape,
  },
  getConsentRequestStatus: {
    consentRequestId: z.string().min(1).describe("Identifier of the consent request"),
  },
  fetchConsent: { consentId: z.string().min(1).describe("Identifier of the consent artefact") },
  notifyHipConsent: { notification: jsonObject.describe("Consent notification sent to the HIP") },
  onHipConsentNotify: {
    acknowledgement: z
      .object({ status: z.enum(["OK", "UNKNOWN"]), consentId: z.string().min(1) })
      .strict()
      .optional()
      .describe("Acknowledgement of the consent notification"),
    ...callbackShape,
  },
  notifyHiuConsent: { notification: jsonObject.describe("Consent notification sent to the HIU") },
  onHiuConsentNotify: {
    acknowledgement: z
      .array(z.object({ status: z.enum(["OK", "UNKNOWN"]), consentId: z.string().min(1) }).strict())
      .optional()
      .describe("Acknowledgements of the consent notifications"),
    ...callbackShape,
  },
  onConsentFetch: {
    consent: jsonObject.optional().describe("Consent artefact response"),
    ...callbackShape,
  },
  onHealthInformationCmRequest: {
    hiRequest: z
      .object({ transactionId: z.string().min(1), sessionStatus: z.enum(["REQUESTED", "ACKNOWLEDGED"]) })
      .strict()
      .optional()
      .describe("Health information request acknowledgement"),
    ...callbackShape,
  },
  requestHealthInformationFromCm: {
    hiRequest: z
      .object({
        consent: z.object({ id: z.string().min(1) }).strict(),
        dataPushUrl: z.string().min(1),
        keyMaterial: jsonObject,
        dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict(),
      })
      .strict()
      .describe("Health information request details"),
  },
  onHealthInformationHipRequest: {
    hiRequest: z
      .object({ transactionId: z.string().min(1), sessionStatus: z.enum(["ACKNOWLEDGED"]) })
      .strict()
      .optional()
      .describe("HIP acknowledgement of the data request"),
    ...callbackShape,
  },
  requestHealthInformationFromHip: {
    transactionId: z.string().min(1).describe("Transaction correlation id"),
    hiRequest: z
      .object({
        consent: z.object({ id: z.string().min(1) }).strict(),
        dataPushUrl: z.string().min(1),
        keyMaterial: jsonObject,
        dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict(),
      })
      .strict()
      .describe("Health information request details"),
  },
  notifyHealthInformation: { notification: jsonObject.describe("Data transfer status notification") },
  getServiceProfile: { serviceId: z.string().min(1).describe("Bridge service identifier") },
  addLinkContexts: {
    link: z
      .object({ accessToken: z.string().min(1), patient: jsonObject })
      .strict()
      .describe("Care contexts to link plus the access token fetched during auth"),
  },
  confirmLink: {
    confirmation: z
      .object({ linkRefNumber: z.string().min(1), token: z.string().min(1) })
      .strict()
      .describe("Linking token submitted by the consent manager"),
  },
  initLink: {
    transactionId: z.string().min(1).describe("Correlation id of the earlier discovery"),
    patient: z
      .object({
        id: z.string().min(1),
        referenceNumber: z.string().min(1),
        careContexts: z.array(z.object({ referenceNumber: z.string().min(1) }).strict()),
      })
      .strict()
      .describe("Patient and care contexts to link"),
  },
  onAddLinkContexts: {
    acknowledgement: z.object({ status: z.enum(["SUCCESS"]) }).strict().optional(),
    ...callbackShape,
  },
  onLinkConfirm: {
    patient: z
      .object({ referenceNumber: z.string().min(1), display: z.string(), careContexts: z.array(jsonObject) })
      .strict()
      .optional()
      .describe("Linked patient care contexts"),
    ...callbackShape,
  },
  onLinkInit: {
    transactionId: z.string().min(1).optional(),
    link: z
      .object({
        referenceNumber: z.string().min(1),
        authenticationType: z.enum(["DIRECT", "MEDIATED"]),
        meta: jsonObject.optional(),
      })
      .strict()
      .optional()
      .describe("Link reference returned by the HIP"),
    ...callbackShape,
  },
  findPatient: {
    query: z
      .object({
        patient: z.object({ id: z.string().min(1) }).strict(),
        requester: z.object({ id: z.string().min(1), type: z.enum(["HIU", "HIP"]) }).strict(),
      })
      .strict()
      .describe("Identification query for a consent-manager user id"),
  },
  onFindPatient: {
    patient: z.object({ id: z.string().min(1), name: z.string() }).strict().optional(),
    ...callbackShape,
  },
  onShareProfile: {
    acknowledgement: z
      .object({ status: z.enum(["SUCCESS", "FAILURE"]), healthId: z.string().min(1) })
      .strict()
      .optional(),
    ...callbackShape,
  },
  shareProfile: {
    patient: z
      .object({ userDemographics: jsonObject, hipCode: z.string().optional() })
      .strict()
      .describe("Patient whose profile should be shared by the HIP"),
  },
  notifyPatientSms: {
    notification: z
      .object({
        phoneNo: z.string().min(1),
        hip: z.object({ id: z.string().min(1), name: z.string().optional() }).strict(),
        careContextInfo: z.string().min(1),
        deeplinkUrl: z.string().optional(),
        receiverName: z.string().optional(),
      })
      .strict()
      .describe("SMS notification to be delivered to the patient"),
  },
  onPatientSmsNotify: {
    status: z.enum(["ACKNOWLEDGED", "ERRORED"]).optional(),
    ...callbackShape,
  },
  initSubscriptionRequest: { subscription: jsonObject.describe("Subscription requested by the HIU") },
  onSubscriptionRequestInit: {
    subscriptionRequest: z.object({ id: z.string().min(1) }).strict().optional(),
    ...callbackShape,
  },
  notifyHiuSubscriptionRequest: {
    notification: z
      .object({
        status: z.enum(["GRANTED", "DENIED"]),
        subscription: jsonObject.optional(),
        subscriptionRequestId: z.string().min(1).optional(),
      })
      .strict()
      .describe("Approval notification for a subscription request"),
  },
  onHiuSubscriptionRequestNotify: {
    acknowledgement: z
      .object({ status: z.enum(["OK"]), subscriptionRequestId: z.string().min(1) })
      .strict()
      .optional(),
    ...callbackShape,
  },
  notifyHiuSubscription: {
    event: z
      .object({
        id: z.string().min(1),
        published: z.string().min(1),
        subscriptionId: z.string().min(1),
        category: z.enum(["LINK"]),
        content: jsonObject,
      })
      .strict()
      .describe("Subscription event notification"),
  },
  onHiuSubscriptionNotify: {
    acknowledgement: z.object({ status: z.enum(["OK"]), eventId: z.string().min(1) }).strict().optional(),
    ...callbackShape,
  },
  confirmAuth: {
    transactionId: z.string().min(1).describe("Transaction id returned by the previous callback"),
    credential: z
      .object({ authCode: z.string().min(1).optional(), demographic: jsonObject.optional() })
      .strict()
      .describe("Authentication credential"),
  },
  fetchAuthModes: {
    query: z
      .object({
        id: z.string().min(1),
        purpose: z.enum(["LINK", "KYC", "KYC_AND_LINK"]),
        requester: z.object({ id: z.string().min(1), type: z.enum(["HIP", "HIU"]) }).strict(),
      })
      .strict()
      .describe("Auth mode query for a patient"),
  },
  initAuth: {
    query: z
      .object({
        id: z.string().min(1),
        purpose: z.enum(["LINK", "KYC", "KYC_AND_LINK"]),
        requester: z.object({ id: z.string().min(1), type: z.enum(["HIP", "HIU"]) }).strict(),
        authMode: z.enum(["MOBILE_OTP", "DIRECT", "DEMOGRAPHICS", "AADHAAR_OTP"]).optional(),
      })
      .strict()
      .describe("Authentication init query for a patient"),
  },
  notifyAuth: {
    auth: z
      .object({
        transactionId: z.string().min(1),
        status: z.enum(["GRANTED", "DENIED"]),
        accessToken: z.string().min(1).optional(),
        patient: jsonObject.optional(),
        validity: jsonObject.optional(),
      })
      .strict()
      .describe("Authentication notification"),
  },
  onAuthConfirm: {
    auth: z
      .object({
        accessToken: z.string().min(1).optional(),
        patient: jsonObject.optional(),
        validity: jsonObject.optional(),
      })
      .strict()
      .optional(),
    ...callbackShape,
  },
  onFetchAuthModes: {
    auth: z
      .object({
        purpose: z.enum(["LINK", "KYC", "KYC_AND_LINK"]),
        modes: z.array(z.enum(["MOBILE_OTP", "DIRECT", "DEMOGRAPHICS", "AADHAAR_OTP"])),
      })
      .strict()
      .optional(),
    ...callbackShape,
  },
  onAuthInit: {
    auth: z
      .object({
        transactionId: z.string().min(1),
        mode: z.enum(["MOBILE_OTP", "DIRECT", "DEMOGRAPHICS", "AADHAAR_OTP"]),
        meta: jsonObject.optional(),
      })
      .strict()
      .optional(),
    ...callbackShape,
  },
  onAuthNotify: {
    acknowledgement: z.object({ status: z.enum(["OK"]) }).strict().optional(),
    ...callbackShape,
  },
};

/** Human readable summary per operation id, used as the tool description. */
const SUMMARIES: Readonly<Record<string, string>> = {
  getOpenIdConfiguration: "Get the gateway OpenID provider metadata (jwks_uri).",
  discoverCareContexts: "Discover a patient's care contexts at a HIP by verified and unverified identifiers.",
  onCareContextsDiscovered: "HIP callback returning the result of a patient care-context discovery request.",
  getCerts: "Fetch the JWKS certificates used to verify gateway JWTs.",
  initConsentRequest: "HIU creates a consent request for a patient's data.",
  onConsentRequestInit: "CM returns the created consent request id or the error that prevented creation.",
  onConsentRequestStatus: "CM pushes a consent request status change (GRANTED, DENIED, EXPIRED).",
  getConsentRequestStatus: "HIU fetches the status of a previously created consent request.",
  fetchConsent: "HIU fetches a consent artefact by consent id.",
  notifyHipConsent: "CM notifies a HIP that a consent was granted, revoked or expired.",
  onHipConsentNotify: "HIP acknowledges a consent notification to the CM.",
  notifyHiuConsent: "CM notifies a HIU that a consent request was granted, denied, revoked or expired.",
  onHiuConsentNotify: "HIU acknowledges a consent notification to the CM.",
  onConsentFetch: "CM returns the fetched consent artefact or an error to the HIU.",
  onHealthInformationCmRequest: "CM acknowledges a health information request and returns the transaction id.",
  requestHealthInformationFromCm: "HIU requests health information from the CM against a consent id.",
  onHealthInformationHipRequest: "HIP acknowledges receipt of a health information request.",
  requestHealthInformationFromHip: "CM forwards a validated health information request to the HIP.",
  notifyHealthInformation: "HIU and HIP exchange data-transfer status notifications.",
  getHeartbeat: "Probe gateway liveness and read its UP/DOWN status.",
  getServiceProfile: "Get a bridge service profile (role, endpoints, active flag) by service id.",
  addLinkContexts: "HIP submits care contexts to the CM for HIP initiated linking.",
  confirmLink: "CM submits the linking token generated by the HIP to confirm a link.",
  initLink: "CM asks the HIP to link care contexts previously discovered for a patient.",
  onAddLinkContexts: "CM callback acknowledging a HIP initiated care-context linking request.",
  onLinkConfirm: "HIP returns the list of care contexts linked after token authentication.",
  onLinkInit: "HIP returns the link reference number and authentication mode for a link request.",
  findPatient: "Identify a patient by consent-manager user id.",
  onFindPatient: "CM returns the patient identification result (name) or an error.",
  onShareProfile: "HIP returns the result of a patient profile share request.",
  shareProfile: "CM requests that a HIP share a patient's profile details.",
  notifyPatientSms: "HIP asks the CM to send an SMS notification with a deeplink to a patient.",
  onPatientSmsNotify: "CM acknowledges the SMS notification sent to the patient.",
  createSession: "Exchange client credentials (or a refresh token) for a gateway access token.",
  initSubscriptionRequest: "HIU creates a subscription request for care-context linkage or data availability.",
  onSubscriptionRequestInit: "CM acknowledges a subscription request and returns its identifier.",
  notifyHiuSubscriptionRequest: "CM notifies a HIU that a subscription request was granted or denied.",
  onHiuSubscriptionRequestNotify: "HIU acknowledges a subscription request notification from the CM.",
  notifyHiuSubscription: "CM notifies a HIU of a subscription event such as a new linked care context.",
  onHiuSubscriptionNotify: "HIU acknowledges a subscription event notification from the CM.",
  confirmAuth: "HIP or HIU confirms user authentication with an auth code or demographics.",
  fetchAuthModes: "Fetch the authentication modes supported for a patient and purpose.",
  initAuth: "HIP or HIU initiates patient authentication; the CM returns a transaction id.",
  notifyAuth: "CM notifies the requester of the outcome of a DIRECT mode authentication.",
  onAuthConfirm: "CM returns the access token and patient details after /auth/confirm.",
  onFetchAuthModes: "CM returns the authentication modes supported for the requested purpose.",
  onAuthInit: "CM returns the authentication session (transaction id and mode) for /auth/init.",
  onAuthNotify: "HIU or HIP acknowledges a DIRECT mode authentication notification.",
};

/** Session payload schema (`POST /sessions`). */
const sessionSchema = z
  .object({
    clientId: z.string().min(1).describe("Registered client id"),
    clientSecret: z.string().min(1).describe("Registered client secret"),
    grantType: z.enum(["client_credentials", "refresh_token"]).describe("OAuth grant type"),
    refreshToken: z.string().min(1).optional().describe("Refresh token for the refresh_token grant"),
  })
  .strict();

/** Path parameters of an operation, generated from its `{placeholder}` segments. */
function pathShape(path: string): z.ZodRawShape {
  const shape: z.ZodRawShape = {};
  for (const token of path.match(/\{[^}]+\}/g) ?? []) {
    const name = token.slice(1, -1);
    const field = name.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
    shape[field] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return shape;
}

/** Strict input schema of one operation: routing headers, path params and payload. */
function inputSchema(operationId: string, path: string): z.ZodTypeAny {
  if (operationId === "createSession") {
    return sessionSchema;
  }
  return z
    .object({
      ...routingShape,
      ...pathShape(path),
      ...envelopeShape,
      ...(PAYLOADS[operationId] ?? {}),
    })
    .strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "accepted" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Tool name derived from the operation id (`getServiceProfile` → `get_service_profile`). */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/**
 * Split validated tool input into the SDK call arguments: path parameters in
 * path order, then the JSON payload, then the routing options.
 */
function callArgs(operationId: string, path: string, input: Record<string, unknown>): unknown[] {
  if (operationId === "createSession") {
    return [input];
  }
  const options: GatewayRequestOptions = {};
  for (const key of ["authorization", "cmId", "hipId", "hiuId"] as const) {
    const value = input[key];
    if (typeof value === "string") {
      options[key] = value;
    }
  }
  const pathValues: string[] = [];
  for (const token of path.match(/\{[^}]+\}/g) ?? []) {
    const name = token.slice(1, -1);
    const field = name.replace(/-([a-z])/g, (_match, letter: string) => letter.toUpperCase());
    pathValues.push(String(input[field]));
  }
  const consumed = new Set([...Object.keys(routingShape), ...Object.keys(envelopeShape), ...Object.keys(pathShape(path))]);
  const body: Record<string, unknown> = {};
  let hasBody = false;
  for (const [key, value] of Object.entries(input)) {
    if (consumed.has(key) || value === undefined) {
      continue;
    }
    body[key] = value;
    hasBody = true;
  }
  const args: unknown[] = [...pathValues];
  if (hasBody) {
    args.push(body);
  }
  args.push(options);
  return args;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = inputSchema(endpoint.operationId, endpoint.path);
    const name = toolName(endpoint.operationId);
    return {
      name,
      description: `${SUMMARIES[endpoint.operationId] ?? endpoint.operationId} (${endpoint.method} ${endpoint.path})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown>;
        try {
          return textResult(await client.call(endpoint.operationId, ...callArgs(endpoint.operationId, endpoint.path, values)));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
