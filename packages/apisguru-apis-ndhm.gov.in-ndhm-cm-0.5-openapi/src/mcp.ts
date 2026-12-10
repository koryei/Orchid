import { z } from "zod";
import { ApiError, OrchidClient, type HeartbeatResponse, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the consent manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ndhm.gov.in-ndhm-cm-0.5-openapi";
const SERVER_VERSION = "0.5.0";

const requestIdSchema = z
  .string()
  .min(1)
  .describe("A nonce, unique for each HTTP request (UUID)");

const timestampSchema = z
  .string()
  .min(20)
  .describe("Date time in UTC with milliseconds, YYYY-MM-DDThh:mm:ss.vZ");

const uuidSchema = z.string().min(1).describe("A UUID identifier");

const respSchema = z
  .object({ requestId: uuidSchema })
  .describe("Reference to the request being answered");

const errorSchema = z
  .object({
    code: z.number().int().optional().describe("Numeric error code"),
    message: z.string().optional().describe("Human readable error message"),
  })
  .describe("Error detail, when the operation failed");

const acknowledgementSchema = z
  .union([z.record(z.string(), z.unknown()), z.array(z.record(z.string(), z.unknown()))])
  .describe("Acknowledgement payload echoed back to the gateway");

const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("Structured request payload");

const requesterSchema = z
  .object({
    id: z.string().min(1).describe("Requester identifier"),
    type: z.enum(["HIP", "HIU"]).describe("Role of the requester"),
  })
  .strict()
  .describe("Identification of the requester");

const querySchema = z
  .object({
    id: z.string().min(1).optional().describe("Patient id understood by the CM"),
    purpose: z.enum(["LINK", "KYC", "KYC_AND_LINK"]).optional().describe("Purpose of the user auth"),
    requester: requesterSchema.optional(),
    authMode: z.string().optional().describe("Requested authentication mode"),
    patient: z.object({ id: z.string().min(1) }).strict().optional().describe("Patient to identify"),
  })
  .strict()
  .describe("Operation specific query block");

const baseFields = { requestId: requestIdSchema, timestamp: timestampSchema };

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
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

interface OperationDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly call: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(
  def: OperationDefinition<Schema>
): (client: OrchidClient) => McpTool<Schema> {
  return (client) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => run(def.inputSchema, input, (parsed) => def.call(client, parsed)),
  });
}

const heartbeatTool = defineTool({
  name: "heartbeat",
  description: "Check that the consent manager is alive (GET /v0.5/heartbeat).",
  method: "GET",
  path: "/v0.5/heartbeat",
  operationId: "heartbeat",
  inputSchema: z.object({}).strict(),
  call: async (client): Promise<HeartbeatResponse> => client.heartbeat(),
});

function envelopeTool<Shape extends z.ZodRawShape>(config: {
  name: string;
  description: string;
  path: string;
  operationId: string;
  shape: Shape;
  call: (client: OrchidClient, body: JsonObject) => Promise<void>;
}): (client: OrchidClient) => McpTool<z.ZodObject<Shape & typeof baseFields>> {
  const inputSchema = z.object({ ...baseFields, ...config.shape }).strict();
  return defineTool({
    name: config.name,
    description: config.description,
    method: "POST",
    path: config.path,
    operationId: config.operationId,
    inputSchema,
    call: async (client, input): Promise<undefined> => {
      await config.call(client, input as JsonObject);
      return undefined;
    },
  });
}

const consentManagerToolDefs: readonly ((client: OrchidClient) => McpTool)[] = [
  heartbeatTool,
  envelopeTool({
    name: "care_contexts_on_discover",
    description:
      "Send the result of a patient care-context discovery request at the HIP end (POST /v0.5/care-contexts/on-discover).",
    path: "/v0.5/care-contexts/on-discover",
    operationId: "careContextsOnDiscover",
    shape: {
      transactionId: uuidSchema,
      resp: respSchema,
      patient: jsonObjectSchema.optional(),
      error: errorSchema.optional(),
    },
    call: (client, body) => client.careContextsOnDiscover(body),
  }),
  envelopeTool({
    name: "consent_requests_init",
    description: "Create a consent request for a patient's data (POST /v0.5/consent-requests/init).",
    path: "/v0.5/consent-requests/init",
    operationId: "consentRequestsInit",
    shape: { consent: jsonObjectSchema },
    call: (client, body) => client.consentRequestsInit(body),
  }),
  envelopeTool({
    name: "consent_requests_status",
    description: "Get the status of a previously created consent request (POST /v0.5/consent-requests/status).",
    path: "/v0.5/consent-requests/status",
    operationId: "consentRequestsStatus",
    shape: { consentRequestId: uuidSchema },
    call: (client, body) => client.consentRequestsStatus(body),
  }),
  envelopeTool({
    name: "consents_fetch",
    description: "Fetch a consent artefact by consent id (POST /v0.5/consents/fetch).",
    path: "/v0.5/consents/fetch",
    operationId: "consentsFetch",
    shape: { consentId: uuidSchema },
    call: (client, body) => client.consentsFetch(body),
  }),
  envelopeTool({
    name: "consents_hip_on_notify",
    description:
      "Acknowledge a consent notification from the HIP side, for revocation or expiry (POST /v0.5/consents/hip/on-notify).",
    path: "/v0.5/consents/hip/on-notify",
    operationId: "consentsHipOnNotify",
    shape: {
      resp: respSchema,
      acknowledgement: acknowledgementSchema.optional(),
      error: errorSchema.optional(),
    },
    call: (client, body) => client.consentsHipOnNotify(body),
  }),
  envelopeTool({
    name: "consents_hiu_on_notify",
    description:
      "Acknowledge a consent notification from the HIU side, for revocation or expiry (POST /v0.5/consents/hiu/on-notify).",
    path: "/v0.5/consents/hiu/on-notify",
    operationId: "consentsHiuOnNotify",
    shape: {
      resp: respSchema,
      acknowledgement: acknowledgementSchema.optional(),
      error: errorSchema.optional(),
    },
    call: (client, body) => client.consentsHiuOnNotify(body),
  }),
  envelopeTool({
    name: "health_information_notify",
    description:
      "Notify data-transfer status between HIU and HIP (POST /v0.5/health-information/notify).",
    path: "/v0.5/health-information/notify",
    operationId: "healthInformationNotify",
    shape: { notification: jsonObjectSchema },
    call: (client, body) => client.healthInformationNotify(body),
  }),
  envelopeTool({
    name: "health_information_on_request",
    description:
      "Acknowledge a health information request from the HIP side (POST /v0.5/health-information/on-request).",
    path: "/v0.5/health-information/on-request",
    operationId: "healthInformationOnRequest",
    shape: { resp: respSchema, hiRequest: jsonObjectSchema.optional(), error: errorSchema.optional() },
    call: (client, body) => client.healthInformationOnRequest(body),
  }),
  envelopeTool({
    name: "health_information_request",
    description: "Request health information against a consent id (POST /v0.5/health-information/request).",
    path: "/v0.5/health-information/request",
    operationId: "healthInformationRequest",
    shape: { hiRequest: jsonObjectSchema },
    call: (client, body) => client.healthInformationRequest(body),
  }),
  envelopeTool({
    name: "links_link_add_contexts",
    description:
      "Submit care contexts for HIP initiated linking of a patient (POST /v0.5/links/link/add-contexts).",
    path: "/v0.5/links/link/add-contexts",
    operationId: "linksLinkAddContexts",
    shape: { link: jsonObjectSchema },
    call: (client, body) => client.linksLinkAddContexts(body),
  }),
  envelopeTool({
    name: "links_link_on_confirm",
    description:
      "Return linked care contexts once the HIP validated the link token (POST /v0.5/links/link/on-confirm).",
    path: "/v0.5/links/link/on-confirm",
    operationId: "linksLinkOnConfirm",
    shape: { resp: respSchema, patient: jsonObjectSchema.optional(), error: errorSchema.optional() },
    call: (client, body) => client.linksLinkOnConfirm(body),
  }),
  envelopeTool({
    name: "links_link_on_init",
    description:
      "Send the result of a care-context link request from the HIP end (POST /v0.5/links/link/on-init).",
    path: "/v0.5/links/link/on-init",
    operationId: "linksLinkOnInit",
    shape: {
      transactionId: uuidSchema,
      resp: respSchema,
      link: jsonObjectSchema.optional(),
      error: errorSchema.optional(),
    },
    call: (client, body) => client.linksLinkOnInit(body),
  }),
  envelopeTool({
    name: "patients_find",
    description:
      "Identify a patient by consent-manager user id (POST /v0.5/patients/find).",
    path: "/v0.5/patients/find",
    operationId: "patientsFind",
    shape: { query: querySchema },
    call: (client, body) => client.patientsFind(body),
  }),
  envelopeTool({
    name: "patients_profile_on_share",
    description:
      "Send the result of a patient profile share request from the HIP end (POST /v0.5/patients/profile/on-share).",
    path: "/v0.5/patients/profile/on-share",
    operationId: "patientsProfileOnShare",
    shape: {
      resp: respSchema,
      acknowledgement: acknowledgementSchema.optional(),
      error: errorSchema.optional(),
    },
    call: (client, body) => client.patientsProfileOnShare(body),
  }),
  envelopeTool({
    name: "subscription_requests_cm_init",
    description:
      "Request a subscription for care-context linkage or data availability (POST /v0.5/subscription-requests/cm/init).",
    path: "/v0.5/subscription-requests/cm/init",
    operationId: "subscriptionRequestsCmInit",
    shape: { subscription: jsonObjectSchema },
    call: (client, body) => client.subscriptionRequestsCmInit(body),
  }),
  envelopeTool({
    name: "subscription_requests_hiu_on_notify",
    description:
      "Acknowledge a subscription request notification from the HIU side (POST /v0.5/subscription-requests/hiu/on-notify).",
    path: "/v0.5/subscription-requests/hiu/on-notify",
    operationId: "subscriptionRequestsHiuOnNotify",
    shape: {
      resp: respSchema,
      acknowledgement: acknowledgementSchema.optional(),
      error: errorSchema.optional(),
    },
    call: (client, body) => client.subscriptionRequestsHiuOnNotify(body),
  }),
  envelopeTool({
    name: "subscriptions_hiu_on_notify",
    description:
      "Acknowledge a subscription notification from the HIU side (POST /v0.5/subscriptions/hiu/on-notify).",
    path: "/v0.5/subscriptions/hiu/on-notify",
    operationId: "subscriptionsHiuOnNotify",
    shape: {
      resp: respSchema,
      acknowledgement: acknowledgementSchema.optional(),
      error: errorSchema.optional(),
    },
    call: (client, body) => client.subscriptionsHiuOnNotify(body),
  }),
  envelopeTool({
    name: "users_auth_confirm",
    description:
      "Confirm a user authentication with OTP, auth code or demographics (POST /v0.5/users/auth/confirm).",
    path: "/v0.5/users/auth/confirm",
    operationId: "usersAuthConfirm",
    shape: {
      transactionId: z.string().min(1).describe("Transaction id returned by /users/auth/init"),
      credential: z
        .object({
          authCode: z.string().optional().describe("OTP or auth code"),
          demographic: jsonObjectSchema.optional().describe("Demographic details for demographic auth"),
        })
        .strict()
        .describe("Authentication credential"),
    },
    call: (client, body) => client.usersAuthConfirm(body),
  }),
  envelopeTool({
    name: "users_auth_fetch_modes",
    description:
      "List supported authentication modes for a patient and purpose (POST /v0.5/users/auth/fetch-modes).",
    path: "/v0.5/users/auth/fetch-modes",
    operationId: "usersAuthFetchModes",
    shape: { query: querySchema },
    call: (client, body) => client.usersAuthFetchModes(body),
  }),
  envelopeTool({
    name: "users_auth_init",
    description: "Initialize user authentication from the HIP side (POST /v0.5/users/auth/init).",
    path: "/v0.5/users/auth/init",
    operationId: "usersAuthInit",
    shape: { query: querySchema },
    call: (client, body) => client.usersAuthInit(body),
  }),
  envelopeTool({
    name: "users_auth_on_notify",
    description:
      "Acknowledge an auth notification for DIRECT authentication (POST /v0.5/users/auth/on-notify).",
    path: "/v0.5/users/auth/on-notify",
    operationId: "usersAuthOnNotify",
    shape: {
      resp: respSchema,
      acknowledgement: acknowledgementSchema.optional(),
      error: errorSchema.optional(),
    },
    call: (client, body) => client.usersAuthOnNotify(body),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return consentManagerToolDefs.map((build) => build(client));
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
