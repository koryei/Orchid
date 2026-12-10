import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthPayload,
  type ClientOptions,
  type ConsentPayload,
  type GatewayRequestOptions,
  type HealthInformationPayload,
  type LinkPayload,
  type PatientPayload,
  type SubscriptionPayload,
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

const requestIdSchema = z.string().min(1).describe("Nonce, unique for each HTTP request");
const timestampSchema = z
  .string()
  .min(1)
  .describe("UTC timestamp in the format YYYY-MM-DDThh:mm:ss.vZ");

const errorSchema = z
  .object({
    code: z.number().int().optional().describe("Gateway error code"),
    message: z.string().optional().describe("Human readable error message"),
  })
  .strict()
  .describe("Gateway error");

const respSchema = z
  .object({ requestId: z.string().min(1).describe("The requestId that was passed") })
  .strict()
  .describe("Correlation reference echoed back to the caller");

const routingShape = {
  authorization: z.string().min(1).optional().describe("Access token issued by the gateway auth server"),
  cmId: z.string().min(1).optional().describe("Suffix of the consent manager the request is intended for"),
  hipId: z.string().min(1).optional().describe("Health information provider the request is intended for"),
  hiuId: z.string().min(1).optional().describe("Health information user the request is intended for"),
};

const envelopeShape = {
  requestId: requestIdSchema.optional(),
  timestamp: timestampSchema.optional(),
};

const callbackShape = {
  resp: respSchema.optional(),
  error: errorSchema.optional(),
};

/** Routing headers shared by every tool input. */
interface Routing {
  authorization?: string | undefined;
  cmId?: string | undefined;
  hipId?: string | undefined;
  hiuId?: string | undefined;
}

function route(input: Routing): GatewayRequestOptions {
  const options: GatewayRequestOptions = {};
  if (input.authorization !== undefined) options.authorization = input.authorization;
  if (input.cmId !== undefined) options.cmId = input.cmId;
  if (input.hipId !== undefined) options.hipId = input.hipId;
  if (input.hiuId !== undefined) options.hiuId = input.hiuId;
  return options;
}

function bodySchema(extra: z.ZodRawShape): z.ZodObject<z.ZodRawShape> {
  return z.object({ ...envelopeShape, ...routingShape, ...extra }).strict();
}

function headerSchema(): z.ZodObject<z.ZodRawShape> {
  return z.object({ ...routingShape }).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "accepted" : typeof data === "string" ? data : JSON.stringify(data);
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

function defineTool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  inputSchema: Schema,
  call: (input: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, call),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const headers = headerSchema();

  const discoverSchema = bodySchema({
    patient: jsonObject.describe("Patient demographics and verified identifiers"),
    transactionId: z.string().min(1).optional().describe("Correlation id for discovery and subsequent linking"),
  });

  const discoveryResultSchema = bodySchema({
    transactionId: z.string().min(1).optional().describe("Correlation id of the original discovery"),
    patient: jsonObject.optional().describe("Matched patient with care contexts"),
    ...callbackShape,
  });

  const consentRequestSchema = bodySchema({
    consent: jsonObject.describe("Consent request details raised by the HIU"),
  });

  const consentRequestInitCallbackSchema = bodySchema({
    consentRequest: z.object({ id: z.string().min(1) }).strict().optional().describe("Created consent request"),
    ...callbackShape,
  });

  const consentRequestStatusCallbackSchema = bodySchema({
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
  });

  const consentRequestStatusSchema = bodySchema({
    consentRequestId: z.string().min(1).describe("Identifier of the consent request"),
  });

  const consentFetchSchema = bodySchema({
    consentId: z.string().min(1).describe("Identifier of the consent artefact"),
  });

  const hipConsentNotificationSchema = bodySchema({
    notification: jsonObject.describe("Consent notification sent to the HIP"),
  });

  const hiuConsentNotificationSchema = bodySchema({
    notification: jsonObject.describe("Consent notification sent to the HIU"),
  });

  const hipConsentAckSchema = bodySchema({
    acknowledgement: z
      .object({ status: z.enum(["OK", "UNKNOWN"]), consentId: z.string().min(1) })
      .strict()
      .optional()
      .describe("Acknowledgement of the consent notification"),
    ...callbackShape,
  });

  const hiuConsentAckSchema = bodySchema({
    acknowledgement: z
      .array(z.object({ status: z.enum(["OK", "UNKNOWN"]), consentId: z.string().min(1) }).strict())
      .optional()
      .describe("Acknowledgements of the consent notifications"),
    ...callbackShape,
  });

  const consentArtefactSchema = bodySchema({
    consent: jsonObject.optional().describe("Consent artefact response"),
    ...callbackShape,
  });

  const healthInformationCmAckSchema = bodySchema({
    hiRequest: z
      .object({
        transactionId: z.string().min(1),
        sessionStatus: z.enum(["REQUESTED", "ACKNOWLEDGED"]),
      })
      .strict()
      .optional()
      .describe("Health information request acknowledgement"),
    ...callbackShape,
  });

  const healthInformationRequestSchema = bodySchema({
    hiRequest: z
      .object({
        consent: z.object({ id: z.string().min(1) }).strict(),
        dataPushUrl: z.string().min(1),
        keyMaterial: jsonObject,
        dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict(),
      })
      .strict()
      .describe("Health information request details"),
  });

  const hipHealthInformationAckSchema = bodySchema({
    hiRequest: z
      .object({ transactionId: z.string().min(1), sessionStatus: z.enum(["ACKNOWLEDGED"]) })
      .strict()
      .optional()
      .describe("HIP acknowledgement of the data request"),
    ...callbackShape,
  });

  const hipHealthInformationRequestSchema = bodySchema({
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
  });

  const healthInformationNotificationSchema = bodySchema({
    notification: jsonObject.describe("Data transfer status notification"),
  });

  const serviceProfileSchema = bodySchema({
    serviceId: z.string().min(1).describe("Bridge service identifier"),
  });

  const linkContextsSchema = bodySchema({
    link: z
      .object({ accessToken: z.string().min(1), patient: jsonObject })
      .strict()
      .describe("Care contexts to link plus the access token fetched during auth"),
  });

  const linkConfirmSchema = bodySchema({
    confirmation: z
      .object({ linkRefNumber: z.string().min(1), token: z.string().min(1) })
      .strict()
      .describe("Linking token submitted by the consent manager"),
  });

  const linkInitSchema = bodySchema({
    transactionId: z.string().min(1).describe("Correlation id of the earlier discovery"),
    patient: z
      .object({
        id: z.string().min(1),
        referenceNumber: z.string().min(1),
        careContexts: z.array(z.object({ referenceNumber: z.string().min(1) }).strict()),
      })
      .strict()
      .describe("Patient and care contexts to link"),
  });

  const linkAckSchema = bodySchema({
    acknowledgement: z.object({ status: z.enum(["SUCCESS"]) }).strict().optional(),
    ...callbackShape,
  });

  const linkResultSchema = bodySchema({
    patient: z
      .object({
        referenceNumber: z.string().min(1),
        display: z.string(),
        careContexts: z.array(jsonObject),
      })
      .strict()
      .optional()
      .describe("Linked patient care contexts"),
    ...callbackShape,
  });

  const linkInitResultSchema = bodySchema({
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
  });

  const findPatientSchema = bodySchema({
    query: z
      .object({
        patient: z.object({ id: z.string().min(1) }).strict(),
        requester: z.object({ id: z.string().min(1), type: z.enum(["HIU", "HIP"]) }).strict(),
      })
      .strict()
      .describe("Identification query for a consent-manager user id"),
  });

  const findPatientResultSchema = bodySchema({
    patient: z.object({ id: z.string().min(1), name: z.string() }).strict().optional(),
    ...callbackShape,
  });

  const profileShareResultSchema = bodySchema({
    acknowledgement: z
      .object({ status: z.enum(["SUCCESS", "FAILURE"]), healthId: z.string().min(1) })
      .strict()
      .optional(),
    ...callbackShape,
  });

  const profileShareSchema = bodySchema({
    patient: z
      .object({ userDemographics: jsonObject, hipCode: z.string().optional() })
      .strict()
      .describe("Patient whose profile should be shared by the HIP"),
  });

  const smsNotifySchema = bodySchema({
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
  });

  const smsNotifyResultSchema = bodySchema({
    status: z.enum(["ACKNOWLEDGED", "ERRORED"]).optional(),
    ...callbackShape,
  });

  const sessionSchema = z
    .object({
      clientId: z.string().min(1).describe("Registered client id"),
      clientSecret: z.string().min(1).describe("Registered client secret"),
      grantType: z.enum(["client_credentials", "refresh_token"]).describe("OAuth grant type"),
      refreshToken: z.string().min(1).optional().describe("Refresh token for the refresh_token grant"),
    })
    .strict();

  const subscriptionRequestSchema = bodySchema({
    subscription: jsonObject.describe("Subscription requested by the HIU"),
  });

  const subscriptionRequestReceiptSchema = bodySchema({
    subscriptionRequest: z.object({ id: z.string().min(1) }).strict().optional(),
    ...callbackShape,
  });

  const subscriptionApprovalSchema = bodySchema({
    notification: z
      .object({
        status: z.enum(["GRANTED", "DENIED"]),
        subscription: jsonObject.optional(),
        subscriptionRequestId: z.string().min(1).optional(),
      })
      .strict()
      .describe("Approval notification for a subscription request"),
  });

  const subscriptionRequestAckSchema = bodySchema({
    acknowledgement: z
      .object({ status: z.enum(["OK"]), subscriptionRequestId: z.string().min(1) })
      .strict()
      .optional(),
    ...callbackShape,
  });

  const subscriptionEventSchema = bodySchema({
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
  });

  const subscriptionEventAckSchema = bodySchema({
    acknowledgement: z
      .object({ status: z.enum(["OK"]), eventId: z.string().min(1) })
      .strict()
      .optional(),
    ...callbackShape,
  });

  const authConfirmSchema = bodySchema({
    transactionId: z.string().min(1).describe("Transaction id returned by the previous callback"),
    credential: z
      .object({ authCode: z.string().min(1).optional(), demographic: jsonObject.optional() })
      .strict()
      .describe("Authentication credential"),
  });

  const authModeQuerySchema = bodySchema({
    query: z
      .object({
        id: z.string().min(1),
        purpose: z.enum(["LINK", "KYC", "KYC_AND_LINK"]),
        requester: z.object({ id: z.string().min(1), type: z.enum(["HIP", "HIU"]) }).strict(),
      })
      .strict()
      .describe("Auth mode query for a patient"),
  });

  const authInitSchema = bodySchema({
    query: z
      .object({
        id: z.string().min(1),
        purpose: z.enum(["LINK", "KYC", "KYC_AND_LINK"]),
        requester: z.object({ id: z.string().min(1), type: z.enum(["HIP", "HIU"]) }).strict(),
        authMode: z.enum(["MOBILE_OTP", "DIRECT", "DEMOGRAPHICS", "AADHAAR_OTP"]).optional(),
      })
      .strict()
      .describe("Authentication init query for a patient"),
  });

  const authNotificationSchema = bodySchema({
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
  });

  const authConfirmResultSchema = bodySchema({
    auth: z
      .object({
        accessToken: z.string().min(1).optional(),
        patient: jsonObject.optional(),
        validity: jsonObject.optional(),
      })
      .strict()
      .optional(),
    ...callbackShape,
  });

  const authModesResultSchema = bodySchema({
    auth: z
      .object({
        purpose: z.enum(["LINK", "KYC", "KYC_AND_LINK"]),
        modes: z.array(z.enum(["MOBILE_OTP", "DIRECT", "DEMOGRAPHICS", "AADHAAR_OTP"])),
      })
      .strict()
      .optional(),
    ...callbackShape,
  });

  const authInitResultSchema = bodySchema({
    auth: z
      .object({
        transactionId: z.string().min(1),
        mode: z.enum(["MOBILE_OTP", "DIRECT", "DEMOGRAPHICS", "AADHAAR_OTP"]),
        meta: jsonObject.optional(),
      })
      .strict()
      .optional(),
    ...callbackShape,
  });

  const authNotifyAckSchema = bodySchema({
    acknowledgement: z.object({ status: z.enum(["OK"]) }).strict().optional(),
    ...callbackShape,
  });

  return [
    defineTool(
      {
        name: "get_openid_configuration",
        description: "Get the gateway OpenID provider metadata (jwks_uri) from GET /v0.5/.well-known/openid-configuration.",
        method: "GET",
        path: "/v0.5/.well-known/openid-configuration",
        operationId: "getOpenIdConfiguration",
      },
      headers,
      async (input) => client.getOpenIdConfiguration(route(input))
    ),
    defineTool(
      {
        name: "discover_care_contexts",
        description: "Discover a patient's care contexts at a HIP by verified and unverified identifiers.",
        method: "POST",
        path: "/v0.5/care-contexts/discover",
        operationId: "discoverCareContexts",
      },
      discoverSchema,
      async (input) =>
        client.discoverCareContexts(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            transactionId: input.transactionId,
            patient: input.patient,
          } satisfies PatientPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_discover_care_contexts",
        description: "HIP callback returning the result of a patient care-context discovery request.",
        method: "POST",
        path: "/v0.5/care-contexts/on-discover",
        operationId: "onCareContextsDiscovered",
      },
      discoveryResultSchema,
      async (input) =>
        client.onCareContextsDiscovered(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            transactionId: input.transactionId,
            patient: input.patient,
            resp: input.resp,
            error: input.error,
          } satisfies PatientPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "get_certs",
        description: "Fetch the JWKS certificates used to verify gateway JWTs from GET /v0.5/certs.",
        method: "GET",
        path: "/v0.5/certs",
        operationId: "getCerts",
      },
      headers,
      async (input) => client.getCerts(route(input))
    ),
    defineTool(
      {
        name: "init_consent_request",
        description: "HIU creates a consent request for a patient's data.",
        method: "POST",
        path: "/v0.5/consent-requests/init",
        operationId: "initConsentRequest",
      },
      consentRequestSchema,
      async (input) =>
        client.initConsentRequest(
          { requestId: input.requestId, timestamp: input.timestamp, consent: input.consent } satisfies ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_consent_request_init",
        description: "CM returns the created consent request id or the error that prevented creation.",
        method: "POST",
        path: "/v0.5/consent-requests/on-init",
        operationId: "onConsentRequestInit",
      },
      consentRequestInitCallbackSchema,
      async (input) =>
        client.onConsentRequestInit(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            consentRequest: input.consentRequest,
            resp: input.resp,
            error: input.error,
          } as ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_consent_request_status",
        description: "CM pushes a consent request status change (GRANTED, DENIED, EXPIRED).",
        method: "POST",
        path: "/v0.5/consent-requests/on-status",
        operationId: "onConsentRequestStatus",
      },
      consentRequestStatusCallbackSchema,
      async (input) =>
        client.onConsentRequestStatus(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            consentRequest: input.consentRequest,
            resp: input.resp,
            error: input.error,
          } as ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "get_consent_request_status",
        description: "HIU fetches the status of a previously created consent request.",
        method: "POST",
        path: "/v0.5/consent-requests/status",
        operationId: "getConsentRequestStatus",
      },
      consentRequestStatusSchema,
      async (input) =>
        client.getConsentRequestStatus(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            consentRequestId: input.consentRequestId,
          } satisfies ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "fetch_consent",
        description: "HIU fetches a consent artefact by consent id.",
        method: "POST",
        path: "/v0.5/consents/fetch",
        operationId: "fetchConsent",
      },
      consentFetchSchema,
      async (input) =>
        client.fetchConsent(
          { requestId: input.requestId, timestamp: input.timestamp, consentId: input.consentId } satisfies ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "notify_hip_consent",
        description: "CM notifies a HIP that a consent was granted, revoked or expired.",
        method: "POST",
        path: "/v0.5/consents/hip/notify",
        operationId: "notifyHipConsent",
      },
      hipConsentNotificationSchema,
      async (input) =>
        client.notifyHipConsent(
          { requestId: input.requestId, timestamp: input.timestamp, notification: input.notification } satisfies ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_hip_consent_notify",
        description: "HIP acknowledges a consent notification to the CM.",
        method: "POST",
        path: "/v0.5/consents/hip/on-notify",
        operationId: "onHipConsentNotify",
      },
      hipConsentAckSchema,
      async (input) =>
        client.onHipConsentNotify(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            acknowledgement: input.acknowledgement,
            resp: input.resp,
            error: input.error,
          } as ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "notify_hiu_consent",
        description: "CM notifies a HIU that a consent request was granted, denied, revoked or expired.",
        method: "POST",
        path: "/v0.5/consents/hiu/notify",
        operationId: "notifyHiuConsent",
      },
      hiuConsentNotificationSchema,
      async (input) =>
        client.notifyHiuConsent(
          { requestId: input.requestId, timestamp: input.timestamp, notification: input.notification } satisfies ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_hiu_consent_notify",
        description: "HIU acknowledges a consent notification to the CM.",
        method: "POST",
        path: "/v0.5/consents/hiu/on-notify",
        operationId: "onHiuConsentNotify",
      },
      hiuConsentAckSchema,
      async (input) =>
        client.onHiuConsentNotify(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            acknowledgement: input.acknowledgement,
            resp: input.resp,
            error: input.error,
          } as ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_consent_fetch",
        description: "CM returns the fetched consent artefact or an error to the HIU.",
        method: "POST",
        path: "/v0.5/consents/on-fetch",
        operationId: "onConsentFetch",
      },
      consentArtefactSchema,
      async (input) =>
        client.onConsentFetch(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            consent: input.consent,
            resp: input.resp,
            error: input.error,
          } as ConsentPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_cm_health_information_request",
        description: "CM acknowledges a health information request and returns the transaction id to the HIU.",
        method: "POST",
        path: "/v0.5/health-information/cm/on-request",
        operationId: "onHealthInformationCmRequest",
      },
      healthInformationCmAckSchema,
      async (input) =>
        client.onHealthInformationCmRequest(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            hiRequest: input.hiRequest,
            resp: input.resp,
            error: input.error,
          } as HealthInformationPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "request_health_information_from_cm",
        description: "HIU requests health information from the CM against a consent id.",
        method: "POST",
        path: "/v0.5/health-information/cm/request",
        operationId: "requestHealthInformationFromCm",
      },
      healthInformationRequestSchema,
      async (input) =>
        client.requestHealthInformationFromCm(
          { requestId: input.requestId, timestamp: input.timestamp, hiRequest: input.hiRequest } satisfies HealthInformationPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_hip_health_information_request",
        description: "HIP acknowledges receipt of a health information request.",
        method: "POST",
        path: "/v0.5/health-information/hip/on-request",
        operationId: "onHealthInformationHipRequest",
      },
      hipHealthInformationAckSchema,
      async (input) =>
        client.onHealthInformationHipRequest(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            hiRequest: input.hiRequest,
            resp: input.resp,
            error: input.error,
          } as HealthInformationPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "request_health_information_from_hip",
        description: "CM forwards a validated health information request to the HIP.",
        method: "POST",
        path: "/v0.5/health-information/hip/request",
        operationId: "requestHealthInformationFromHip",
      },
      hipHealthInformationRequestSchema,
      async (input) =>
        client.requestHealthInformationFromHip(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            transactionId: input.transactionId,
            hiRequest: input.hiRequest,
          } satisfies HealthInformationPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "notify_health_information",
        description: "HIU and HIP exchange data-transfer status notifications.",
        method: "POST",
        path: "/v0.5/health-information/notify",
        operationId: "notifyHealthInformation",
      },
      healthInformationNotificationSchema,
      async (input) =>
        client.notifyHealthInformation(
          { requestId: input.requestId, timestamp: input.timestamp, notification: input.notification } satisfies HealthInformationPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "get_heartbeat",
        description: "Probe gateway liveness and read its UP/DOWN status from GET /v0.5/heartbeat.",
        method: "GET",
        path: "/v0.5/heartbeat",
        operationId: "getHeartbeat",
      },
      headers,
      async (input) => client.getHeartbeat(route(input))
    ),
    defineTool(
      {
        name: "get_service_profile",
        description: "Get a bridge service profile (role, endpoints, active flag) by service id.",
        method: "GET",
        path: "/v0.5/hi-services/{service-id}",
        operationId: "getServiceProfile",
      },
      serviceProfileSchema,
      async (input) => client.getServiceProfile(input.serviceId, route(input))
    ),
    defineTool(
      {
        name: "add_link_contexts",
        description: "HIP submits care contexts to the CM for HIP initiated linking.",
        method: "POST",
        path: "/v0.5/links/link/add-contexts",
        operationId: "addLinkContexts",
      },
      linkContextsSchema,
      async (input) =>
        client.addLinkContexts(
          { requestId: input.requestId, timestamp: input.timestamp, link: input.link } satisfies LinkPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "confirm_link",
        description: "CM submits the linking token generated by the HIP to confirm a link.",
        method: "POST",
        path: "/v0.5/links/link/confirm",
        operationId: "confirmLink",
      },
      linkConfirmSchema,
      async (input) =>
        client.confirmLink(
          { requestId: input.requestId, timestamp: input.timestamp, confirmation: input.confirmation } satisfies LinkPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "init_link",
        description: "CM asks the HIP to link care contexts previously discovered for a patient.",
        method: "POST",
        path: "/v0.5/links/link/init",
        operationId: "initLink",
      },
      linkInitSchema,
      async (input) =>
        client.initLink(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            transactionId: input.transactionId,
            patient: input.patient,
          } satisfies LinkPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_add_link_contexts",
        description: "CM callback acknowledging a HIP initiated care-context linking request.",
        method: "POST",
        path: "/v0.5/links/link/on-add-contexts",
        operationId: "onAddLinkContexts",
      },
      linkAckSchema,
      async (input) =>
        client.onAddLinkContexts(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            acknowledgement: input.acknowledgement,
            resp: input.resp,
            error: input.error,
          } as LinkPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_link_confirm",
        description: "HIP returns the list of care contexts linked after token authentication.",
        method: "POST",
        path: "/v0.5/links/link/on-confirm",
        operationId: "onLinkConfirm",
      },
      linkResultSchema,
      async (input) =>
        client.onLinkConfirm(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            patient: input.patient,
            resp: input.resp,
            error: input.error,
          } as LinkPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_link_init",
        description: "HIP returns the link reference number and authentication mode for a link request.",
        method: "POST",
        path: "/v0.5/links/link/on-init",
        operationId: "onLinkInit",
      },
      linkInitResultSchema,
      async (input) =>
        client.onLinkInit(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            transactionId: input.transactionId,
            link: input.link,
            resp: input.resp,
            error: input.error,
          } as LinkPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "find_patient",
        description: "Identify a patient by consent-manager user id.",
        method: "POST",
        path: "/v0.5/patients/find",
        operationId: "findPatient",
      },
      findPatientSchema,
      async (input) =>
        client.findPatient(
          { requestId: input.requestId, timestamp: input.timestamp, query: input.query } satisfies PatientPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_find_patient",
        description: "CM returns the patient identification result (name) or an error.",
        method: "POST",
        path: "/v0.5/patients/on-find",
        operationId: "onFindPatient",
      },
      findPatientResultSchema,
      async (input) =>
        client.onFindPatient(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            patient: input.patient,
            resp: input.resp,
            error: input.error,
          } as PatientPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_share_profile",
        description: "HIP returns the result of a patient profile share request.",
        method: "POST",
        path: "/v0.5/patients/profile/on-share",
        operationId: "onShareProfile",
      },
      profileShareResultSchema,
      async (input) =>
        client.onShareProfile(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            acknowledgement: input.acknowledgement,
            resp: input.resp,
            error: input.error,
          } as PatientPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "share_profile",
        description: "CM requests that a HIP share a patient's profile details.",
        method: "POST",
        path: "/v0.5/patients/profile/share",
        operationId: "shareProfile",
      },
      profileShareSchema,
      async (input) =>
        client.shareProfile(
          { requestId: input.requestId, timestamp: input.timestamp, patient: input.patient } satisfies PatientPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "notify_patient_sms",
        description: "HIP asks the CM to send an SMS notification with a deeplink to a patient.",
        method: "POST",
        path: "/v0.5/patients/sms/notify",
        operationId: "notifyPatientSms",
      },
      smsNotifySchema,
      async (input) =>
        client.notifyPatientSms(
          { requestId: input.requestId, timestamp: input.timestamp, notification: input.notification } satisfies PatientPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_patient_sms_notify",
        description: "CM acknowledges the SMS notification sent to the patient.",
        method: "POST",
        path: "/v0.5/patients/sms/on-notify",
        operationId: "onPatientSmsNotify",
      },
      smsNotifyResultSchema,
      async (input) =>
        client.onPatientSmsNotify(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            status: input.status,
            resp: input.resp,
            error: input.error,
          } as PatientPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "create_session",
        description: "Exchange client credentials (or a refresh token) for a gateway access token.",
        method: "POST",
        path: "/v0.5/sessions",
        operationId: "createSession",
      },
      sessionSchema,
      async (input) => client.createSession(input)
    ),
    defineTool(
      {
        name: "init_subscription_request",
        description: "HIU creates a subscription request for care-context linkage or data availability.",
        method: "POST",
        path: "/v0.5/subscription-requests/cm/init",
        operationId: "initSubscriptionRequest",
      },
      subscriptionRequestSchema,
      async (input) =>
        client.initSubscriptionRequest(
          { requestId: input.requestId, timestamp: input.timestamp, subscription: input.subscription } satisfies SubscriptionPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_subscription_request_init",
        description: "CM acknowledges a subscription request and returns its identifier.",
        method: "POST",
        path: "/v0.5/subscription-requests/cm/on-init",
        operationId: "onSubscriptionRequestInit",
      },
      subscriptionRequestReceiptSchema,
      async (input) =>
        client.onSubscriptionRequestInit(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            subscriptionRequest: input.subscriptionRequest,
            resp: input.resp,
            error: input.error,
          } as SubscriptionPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "notify_hiu_subscription_request",
        description: "CM notifies a HIU that a subscription request was granted, denied, revoked or expired.",
        method: "POST",
        path: "/v0.5/subscription-requests/hiu/notify",
        operationId: "notifyHiuSubscriptionRequest",
      },
      subscriptionApprovalSchema,
      async (input) =>
        client.notifyHiuSubscriptionRequest(
          { requestId: input.requestId, timestamp: input.timestamp, notification: input.notification } satisfies SubscriptionPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_hiu_subscription_request_notify",
        description: "HIU acknowledges a subscription request notification from the CM.",
        method: "POST",
        path: "/v0.5/subscription-requests/hiu/on-notify",
        operationId: "onHiuSubscriptionRequestNotify",
      },
      subscriptionRequestAckSchema,
      async (input) =>
        client.onHiuSubscriptionRequestNotify(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            acknowledgement: input.acknowledgement,
            resp: input.resp,
            error: input.error,
          } as SubscriptionPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "notify_hiu_subscription",
        description: "CM notifies a HIU of a subscription event such as a new linked care context.",
        method: "POST",
        path: "/v0.5/subscriptions/hiu/notify",
        operationId: "notifyHiuSubscription",
      },
      subscriptionEventSchema,
      async (input) =>
        client.notifyHiuSubscription(
          { requestId: input.requestId, timestamp: input.timestamp, event: input.event } as SubscriptionPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_hiu_subscription_notify",
        description: "HIU acknowledges a subscription event notification from the CM.",
        method: "POST",
        path: "/v0.5/subscriptions/hiu/on-notify",
        operationId: "onHiuSubscriptionNotify",
      },
      subscriptionEventAckSchema,
      async (input) =>
        client.onHiuSubscriptionNotify(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            acknowledgement: input.acknowledgement,
            resp: input.resp,
            error: input.error,
          } as SubscriptionPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "confirm_auth",
        description: "HIP or HIU confirms user authentication with an auth code or demographics.",
        method: "POST",
        path: "/v0.5/users/auth/confirm",
        operationId: "confirmAuth",
      },
      authConfirmSchema,
      async (input) =>
        client.confirmAuth(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            transactionId: input.transactionId,
            credential: input.credential,
          } satisfies AuthPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "fetch_auth_modes",
        description: "Fetch the authentication modes supported for a patient and purpose.",
        method: "POST",
        path: "/v0.5/users/auth/fetch-modes",
        operationId: "fetchAuthModes",
      },
      authModeQuerySchema,
      async (input) =>
        client.fetchAuthModes(
          { requestId: input.requestId, timestamp: input.timestamp, query: input.query } satisfies AuthPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "init_auth",
        description: "HIP or HIU initiates patient authentication; the CM returns a transaction id.",
        method: "POST",
        path: "/v0.5/users/auth/init",
        operationId: "initAuth",
      },
      authInitSchema,
      async (input) =>
        client.initAuth(
          { requestId: input.requestId, timestamp: input.timestamp, query: input.query } satisfies AuthPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "notify_auth",
        description: "CM notifies the requester of the outcome of a DIRECT mode authentication.",
        method: "POST",
        path: "/v0.5/users/auth/notify",
        operationId: "notifyAuth",
      },
      authNotificationSchema,
      async (input) =>
        client.notifyAuth(
          { requestId: input.requestId, timestamp: input.timestamp, auth: input.auth } satisfies AuthPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_auth_confirm",
        description: "CM returns the access token and patient details after /auth/confirm.",
        method: "POST",
        path: "/v0.5/users/auth/on-confirm",
        operationId: "onAuthConfirm",
      },
      authConfirmResultSchema,
      async (input) =>
        client.onAuthConfirm(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            auth: input.auth,
            resp: input.resp,
            error: input.error,
          } as AuthPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_fetch_auth_modes",
        description: "CM returns the authentication modes supported for the requested purpose.",
        method: "POST",
        path: "/v0.5/users/auth/on-fetch-modes",
        operationId: "onFetchAuthModes",
      },
      authModesResultSchema,
      async (input) =>
        client.onFetchAuthModes(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            auth: input.auth,
            resp: input.resp,
            error: input.error,
          } as AuthPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_auth_init",
        description: "CM returns the authentication session (transaction id and mode) for /auth/init.",
        method: "POST",
        path: "/v0.5/users/auth/on-init",
        operationId: "onAuthInit",
      },
      authInitResultSchema,
      async (input) =>
        client.onAuthInit(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            auth: input.auth,
            resp: input.resp,
            error: input.error,
          } as AuthPayload,
          route(input)
        )
    ),
    defineTool(
      {
        name: "on_auth_notify",
        description: "HIU or HIP acknowledges a DIRECT mode authentication notification.",
        method: "POST",
        path: "/v0.5/users/auth/on-notify",
        operationId: "onAuthNotify",
      },
      authNotifyAckSchema,
      async (input) =>
        client.onAuthNotify(
          {
            requestId: input.requestId,
            timestamp: input.timestamp,
            acknowledgement: input.acknowledgement,
            resp: input.resp,
            error: input.error,
          } as AuthPayload,
          route(input)
        )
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
