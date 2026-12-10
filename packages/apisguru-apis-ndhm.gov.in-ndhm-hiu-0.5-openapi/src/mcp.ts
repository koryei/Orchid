import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type CallParams,
  type ClientOptions,
  type EndpointSpec,
  type HiuHeaders,
  type JsonBody,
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

/** Semantic MCP server exposing every operation of the NDHM HIU API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ndhm.gov.in-ndhm-hiu-0.5-openapi";
const SERVER_VERSION = "0.5.0";

const headerShape = {
  authorization: z.string().min(1).optional().describe("Access token issued by the gateway auth server"),
  cmId: z.string().min(1).optional().describe("Suffix of the consent manager the request is intended for"),
  hipId: z.string().min(1).optional().describe("Identifier of the health information provider"),
  hiuId: z.string().min(1).optional().describe("Identifier of the health information user"),
  originId: z.string().min(1).optional().describe("Identifier of the originating provider user"),
};

const bodySchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body as defined by the OpenAPI document for this operation");

/** Schema of operations without a request body (`GET` operations). */
const readSchema = z.object(headerShape).strict();

/** Schema of operations with a required JSON request body (`POST` operations). */
const writeSchema = z.object({ ...headerShape, body: bodySchema }).strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "accepted";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

function toCallParams(parsed: HiuHeaders & { body?: JsonBody }): CallParams {
  const params: CallParams = {};
  if (parsed.authorization !== undefined) params.authorization = parsed.authorization;
  if (parsed.cmId !== undefined) params.cmId = parsed.cmId;
  if (parsed.hipId !== undefined) params.hipId = parsed.hipId;
  if (parsed.hiuId !== undefined) params.hiuId = parsed.hiuId;
  if (parsed.originId !== undefined) params.originId = parsed.originId;
  if (parsed.body !== undefined) params.body = parsed.body;
  return params;
}

function toolName(endpoint: EndpointSpec): string {
  return endpoint.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

const DESCRIPTIONS: Readonly<Record<string, string>> = {
  getOpenIdConfiguration: "Read the OpenID configuration of the gateway from GET /v0.5/.well-known/openid-configuration.",
  getCerts: "Read the JWKS certificates used for JWT verification from GET /v0.5/certs.",
  initConsentRequest: "Create a consent request for data about a patient by an HIU user via POST /v0.5/consent-requests/init.",
  onInitConsentRequest: "Handle the result of consent request creation (consentRequest id or error) via POST /v0.5/consent-requests/on-init.",
  onStatusConsentRequest: "Handle the status of a consent request (GRANTED, DENIED, EXPIRED) via POST /v0.5/consent-requests/on-status.",
  getConsentRequestStatus: "Query the status of a previously created consent request via POST /v0.5/consent-requests/status.",
  fetchConsentArtefact: "Fetch a granted consent artefact by consent id via POST /v0.5/consents/fetch.",
  notifyConsentHiu: "Notify an HIU about a consent granted, denied, revoked or expired via POST /v0.5/consents/hiu/notify.",
  onNotifyConsentHiu: "Acknowledge consent notifications for REVOKED or EXPIRED consents via POST /v0.5/consents/hiu/on-notify.",
  onFetchConsentArtefact: "Handle the result of a consent artefact fetch (consent or error) via POST /v0.5/consents/on-fetch.",
  requestHealthInformation: "Request health information against a consent id via POST /v0.5/health-information/cm/request.",
  onRequestHealthInformation: "Handle the health information request acknowledgement (hiRequest transactionId or error) via POST /v0.5/health-information/hiu/on-request.",
  notifyHealthInformation: "Send data-flow notifications (sessionStatus and hiStatus per care context) via POST /v0.5/health-information/notify.",
  transferHealthInformation: "Push encrypted health data entries to the HIU data push URL via POST /v0.5/health-information/transfer.",
  getHeartbeat: "Check the health of the HIU service via GET /v0.5/heartbeat.",
  findPatient: "Identify a patient by her consent-manager user-id via POST /v0.5/patients/find.",
  onFindPatient: "Handle the patient identification result (patient details or error) via POST /v0.5/patients/on-find.",
  createSession: "Obtain an access token from client credentials via POST /v0.5/sessions.",
  initSubscriptionRequest: "Create a subscription request for care-context linkages or data availability via POST /v0.5/subscription-requests/cm/init.",
  notifySubscriptionRequestHiu: "Notify an HIU that a subscription request was granted, denied, revoked or expired via POST /v0.5/subscription-requests/hiu/notify.",
  onInitSubscriptionRequestHiu: "Acknowledge a subscription request and return its id via POST /v0.5/subscription-requests/hiu/on-init.",
  onNotifySubscriptionRequestHiu: "Acknowledge a subscription request notification via POST /v0.5/subscription-requests/hiu/on-notify.",
  notifySubscriptionHiu: "Notify an HIU of a linked care-context or newly available data via POST /v0.5/subscriptions/hiu/notify.",
  onNotifySubscriptionHiu: "Acknowledge a subscription notification via POST /v0.5/subscriptions/hiu/on-notify.",
  confirmUserAuth: "Confirm user authentication with token, OTP or demographics via POST /v0.5/users/auth/confirm.",
  fetchUserAuthModes: "Query the supported authentication modes for a patient purpose via POST /v0.5/users/auth/fetch-modes.",
  initUserAuth: "Initialize user authentication from HIP/HIU via POST /v0.5/users/auth/init.",
  notifyUserAuth: "Notify the requester of a DIRECT mode authentication result via POST /v0.5/users/auth/notify.",
  onConfirmUserAuth: "Handle the confirmation of a MEDIATED authentication via POST /v0.5/users/auth/on-confirm.",
  onFetchUserAuthModes: "Handle the authentication modes identification result via POST /v0.5/users/auth/on-fetch-modes.",
  onInitUserAuth: "Handle the user authentication initialization response (transactionId and mode) via POST /v0.5/users/auth/on-init.",
  onNotifyUserAuth: "Acknowledge an auth notification for DIRECT authentication via POST /v0.5/users/auth/on-notify.",
};

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const description = DESCRIPTIONS[endpoint.operationId] ?? `${endpoint.method} ${endpoint.path}`;
    if (endpoint.method === "GET") {
      return {
        name: toolName(endpoint),
        description,
        method: endpoint.method,
        path: endpoint.path,
        operationId: endpoint.operationId,
        inputSchema: readSchema,
        handler: (input) =>
          run(readSchema, input, async (parsed): Promise<unknown> =>
            client.call(endpoint.method, endpoint.path, toCallParams(parsed))
          ),
      };
    }
    return {
      name: toolName(endpoint),
      description,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed): Promise<unknown> =>
          client.call(endpoint.method, endpoint.path, toCallParams(parsed))
        ),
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
