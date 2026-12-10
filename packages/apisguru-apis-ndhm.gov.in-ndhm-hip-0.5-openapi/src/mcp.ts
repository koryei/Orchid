import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the NDHM HIP API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ndhm.gov.in-ndhm-hip-0.5-openapi";
const SERVER_VERSION = "0.5.0";

type HeaderKey = "authorization" | "xHipId" | "xCmId" | "xHiuId";

const HEADER_NAMES: Readonly<Record<HeaderKey, string>> = {
  authorization: "Authorization",
  xHipId: "X-HIP-ID",
  xCmId: "X-CM-ID",
  xHiuId: "X-HIU-ID",
};

const HEADER_SCHEMAS: Readonly<Record<HeaderKey, z.ZodString>> = {
  authorization: z
    .string()
    .min(1)
    .describe("Authorization: access token issued by the gateway auth server"),
  xHipId: z.string().min(1).describe("X-HIP-ID: identifier of the target health information provider"),
  xCmId: z.string().min(1).describe("X-CM-ID: suffix of the consent manager the request is intended for"),
  xHiuId: z.string().min(1).describe("X-HIU-ID: identifier of the target health information user"),
};

const querySchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .describe("Optional query string parameters");

interface ToolSpec {
  readonly name: string;
  readonly summary: string;
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly headers: readonly HeaderKey[];
  readonly bodySchemaName?: string;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "get_openid_configuration",
    summary: "Get the OpenID configuration (jwks_uri) of the gateway.",
    operationId: "getOpenIdConfiguration",
    method: "GET",
    path: "/v0.5/.well-known/openid-configuration",
    headers: [],
  },
  {
    name: "discover_care_contexts",
    summary: "Request patient care-context discovery for a HIP from the gateway.",
    operationId: "discoverCareContexts",
    method: "POST",
    path: "/v0.5/care-contexts/discover",
    headers: ["authorization", "xHipId"],
    bodySchemaName: "PatientDiscoveryRequest",
  },
  {
    name: "on_discover_care_contexts",
    summary: "Return the result of a patient care-context discovery request to the gateway.",
    operationId: "onDiscoverCareContexts",
    method: "POST",
    path: "/v0.5/care-contexts/on-discover",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "PatientDiscoveryResult",
  },
  {
    name: "get_certs",
    summary: "Get the certificates/keys used for JWT verification.",
    operationId: "getCerts",
    method: "GET",
    path: "/v0.5/certs",
    headers: [],
  },
  {
    name: "consent_hip_notify",
    summary: "Consent notification (granted/revoked/expired) delivered to the HIP.",
    operationId: "consentHipNotify",
    method: "POST",
    path: "/v0.5/consents/hip/notify",
    headers: ["authorization", "xHipId"],
    bodySchemaName: "HIPConsentNotification",
  },
  {
    name: "consent_hip_on_notify",
    summary: "HIP acknowledgement of a consent notification.",
    operationId: "consentHipOnNotify",
    method: "POST",
    path: "/v0.5/consents/hip/on-notify",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "HIPConsentNotificationResponse",
  },
  {
    name: "health_information_hip_on_request",
    summary: "HIP acknowledgement of a health information request receipt.",
    operationId: "healthInformationHipOnRequest",
    method: "POST",
    path: "/v0.5/health-information/hip/on-request",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "HIPHealthInformationRequestAcknowledgement",
  },
  {
    name: "health_information_hip_request",
    summary: "Consent manager requests health information from the HIP against a consent artefact.",
    operationId: "healthInformationHipRequest",
    method: "POST",
    path: "/v0.5/health-information/hip/request",
    headers: ["authorization", "xHipId"],
    bodySchemaName: "HIPHealthInformationRequest",
  },
  {
    name: "health_information_notify",
    summary: "Notifications corresponding to events during data flow (session and HI statuses).",
    operationId: "healthInformationNotify",
    method: "POST",
    path: "/v0.5/health-information/notify",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "HealthInformationNotification",
  },
  {
    name: "health_information_transfer",
    summary: "Health information transfer callback (dataPushUrl) invoked directly by the HIP data bridge.",
    operationId: "healthInformationTransfer",
    method: "POST",
    path: "/v0.5/health-information/transfer",
    headers: ["authorization"],
    bodySchemaName: "DataNotification",
  },
  {
    name: "get_heartbeat",
    summary: "Service heartbeat returning UP or DOWN with a timestamp.",
    operationId: "getHeartbeat",
    method: "GET",
    path: "/v0.5/heartbeat",
    headers: [],
  },
  {
    name: "link_add_contexts",
    summary: "HIP initiated care-context linking request for a patient.",
    operationId: "linkAddContexts",
    method: "POST",
    path: "/v0.5/links/link/add-contexts",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "PatientCareContextLinkRequest",
  },
  {
    name: "link_confirm",
    summary: "Submit the token sent by the HIP during the link request.",
    operationId: "linkConfirm",
    method: "POST",
    path: "/v0.5/links/link/confirm",
    headers: ["authorization", "xHipId"],
    bodySchemaName: "LinkConfirmationRequest",
  },
  {
    name: "link_init",
    summary: "Link the care contexts associated with a single patient.",
    operationId: "linkInit",
    method: "POST",
    path: "/v0.5/links/link/init",
    headers: ["authorization", "xHipId"],
    bodySchemaName: "PatientLinkReferenceRequest",
  },
  {
    name: "link_on_add_contexts",
    summary: "Callback acknowledging a HIP initiated patient linking request.",
    operationId: "linkOnAddContexts",
    method: "POST",
    path: "/v0.5/links/link/on-add-contexts",
    headers: ["authorization", "xHipId"],
    bodySchemaName: "PatientCareContextLinkResponse",
  },
  {
    name: "link_on_confirm",
    summary: "Token authenticated by the HIP, completing the care-context linkage.",
    operationId: "linkOnConfirm",
    method: "POST",
    path: "/v0.5/links/link/on-confirm",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "PatientLinkResult",
  },
  {
    name: "link_on_init",
    summary: "Result of a patient care-context link request returned by the HIP.",
    operationId: "linkOnInit",
    method: "POST",
    path: "/v0.5/links/link/on-init",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "PatientLinkReferenceResult",
  },
  {
    name: "on_share_profile",
    summary: "Result of a patient share profile request at the HIP.",
    operationId: "onShareProfile",
    method: "POST",
    path: "/v0.5/patients/profile/on-share",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "ShareProfileResult",
  },
  {
    name: "share_profile",
    summary: "Request for sharing the patient's profile details with the HIP.",
    operationId: "shareProfile",
    method: "POST",
    path: "/v0.5/patients/profile/share",
    headers: ["authorization", "xHipId"],
    bodySchemaName: "ShareProfileRequest",
  },
  {
    name: "notify_patient_sms",
    summary: "HIP sends an SMS notification with a custom deeplink to the patient.",
    operationId: "notifyPatientSms",
    method: "POST",
    path: "/v0.5/patients/sms/notify",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "PatientSMSNotifcationRequest",
  },
  {
    name: "on_notify_patient_sms",
    summary: "Acknowledgement of the SMS notification sent to the patient by the HIP.",
    operationId: "onNotifyPatientSms",
    method: "POST",
    path: "/v0.5/patients/sms/on-notify",
    headers: ["authorization", "xHipId"],
    bodySchemaName: "PatientSMSNotifcationResponse",
  },
  {
    name: "create_session",
    summary: "Exchange a client id and secret for an access token.",
    operationId: "createSession",
    method: "POST",
    path: "/v0.5/sessions",
    headers: [],
    bodySchemaName: "SessionRequest",
  },
  {
    name: "confirm_auth",
    summary: "HIP/HIU confirms user authentication by sending the token, OTP or demographic details.",
    operationId: "confirmAuth",
    method: "POST",
    path: "/v0.5/users/auth/confirm",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "PatientAuthConfirmRequest",
  },
  {
    name: "fetch_auth_modes",
    summary: "Identify the authentication modes supported for a patient and purpose.",
    operationId: "fetchAuthModes",
    method: "POST",
    path: "/v0.5/users/auth/fetch-modes",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "PatientAuthModeQueryRequest",
  },
  {
    name: "init_auth",
    summary: "Initialize user authentication from the HIP.",
    operationId: "initAuth",
    method: "POST",
    path: "/v0.5/users/auth/init",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "PatientAuthInitRequest",
  },
  {
    name: "notify_auth",
    summary: "Consent manager notification for the DIRECT mode of authentication.",
    operationId: "notifyAuth",
    method: "POST",
    path: "/v0.5/users/auth/notify",
    headers: ["authorization", "xHipId", "xHiuId"],
    bodySchemaName: "PatientAuthNotification",
  },
  {
    name: "on_confirm_auth",
    summary: "Callback for /auth/confirm in MEDIATED authentication mode.",
    operationId: "onConfirmAuth",
    method: "POST",
    path: "/v0.5/users/auth/on-confirm",
    headers: ["authorization", "xHipId", "xHiuId"],
    bodySchemaName: "PatientAuthConfirmResponse",
  },
  {
    name: "on_fetch_auth_modes",
    summary: "Identification result for a consent-manager user-id with the supported auth modes.",
    operationId: "onFetchAuthModes",
    method: "POST",
    path: "/v0.5/users/auth/on-fetch-modes",
    headers: ["authorization", "xHipId", "xHiuId"],
    bodySchemaName: "PatientAuthModeQueryResponse",
  },
  {
    name: "on_init_auth",
    summary: "Response to the user authentication initialization from the HIP.",
    operationId: "onInitAuth",
    method: "POST",
    path: "/v0.5/users/auth/on-init",
    headers: ["authorization", "xHipId", "xHiuId"],
    bodySchemaName: "PatientAuthInitResponse",
  },
  {
    name: "on_notify_auth",
    summary: "HIU/HIP acknowledgement for receipt of an auth notification in DIRECT mode.",
    operationId: "onNotifyAuth",
    method: "POST",
    path: "/v0.5/users/auth/on-notify",
    headers: ["authorization", "xCmId"],
    bodySchemaName: "PatientAuthNotificationAcknowledgement",
  },
];

const sessionsBodySchema = z
  .object({
    clientId: z.string().min(1).describe("Registered client identifier"),
    clientSecret: z.string().min(1).describe("Registered client secret"),
  })
  .strict();

function buildSchema(spec: ToolSpec): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {};
  for (const key of spec.headers) {
    shape[key] = HEADER_SCHEMAS[key];
  }
  if (spec.bodySchemaName === "SessionRequest") {
    shape.body = sessionsBodySchema;
  } else if (spec.bodySchemaName !== undefined) {
    shape.body = z
      .record(z.string(), z.unknown())
      .describe(`JSON request body validated against the OpenAPI schema ${spec.bodySchemaName}`);
  } else {
    shape.query = querySchema.optional();
  }
  return z.object(shape).strict();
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

function pickHeaders(spec: ToolSpec, data: Readonly<Record<string, unknown>>): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const key of spec.headers) {
    const value = data[key];
    if (typeof value === "string" && value.length > 0) {
      headers[HEADER_NAMES[key]] = value;
    }
  }
  return headers;
}

function makeTool(client: OrchidClient, spec: ToolSpec): McpTool {
  const inputSchema = buildSchema(spec);
  return {
    name: spec.name,
    description: spec.summary,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data: Readonly<Record<string, unknown>> = parsed.data;
      const headers = pickHeaders(spec, data);
      try {
        if (spec.bodySchemaName !== undefined) {
          const body = data["body"] as JsonObject;
          return textResult(await client.request(spec.method, spec.path, { headers, body }));
        }
        const query = data["query"] as Record<string, QueryValue> | undefined;
        return textResult(await client.request(spec.method, spec.path, { headers, query }));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => makeTool(client, spec));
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
