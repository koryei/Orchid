import { z } from "zod";
import {
  TrafficDirectorClient,
  type ClientOptions,
  type ClientStatusRequest,
  type ClientStatusResponse,
  type RequestOptions,
  type ValueMatcher,
} from "./client.js";

const SemanticVersionInput = z
  .object({
    majorNumber: z.number().int().min(0).optional(),
    minorNumber: z.number().int().min(0).optional(),
    patch: z.number().int().min(0).optional(),
  })
  .strict();

const BuildVersionInput = z
  .object({
    metadata: z.record(z.string(), z.unknown()).optional(),
    version: SemanticVersionInput.optional(),
  })
  .strict();

const LocalityInput = z
  .object({
    region: z.string().optional(),
    subZone: z.string().optional(),
    zone: z.string().optional(),
  })
  .strict();

const ExtensionInput = z
  .object({
    category: z.string().optional(),
    disabled: z.boolean().optional(),
    name: z.string().optional(),
    typeDescriptor: z.string().optional(),
    typeUrls: z.array(z.string()).optional(),
    version: BuildVersionInput.optional(),
  })
  .strict();

const ContextParamsInput = z
  .object({
    params: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const SocketAddressInput = z
  .object({
    address: z.string().optional(),
    ipv4Compat: z.boolean().optional(),
    namedPort: z.string().optional(),
    portValue: z.number().int().min(0).max(65535).optional(),
    protocol: z.enum(["TCP", "UDP"]).optional(),
    resolverName: z.string().optional(),
  })
  .strict();

const AddressInput = z
  .object({
    envoyInternalAddress: z
      .object({ endpointId: z.string().optional(), serverListenerName: z.string().optional() })
      .strict()
      .optional(),
    pipe: z.object({ mode: z.number().int().optional(), path: z.string().optional() }).strict().optional(),
    socketAddress: SocketAddressInput.optional(),
  })
  .strict();

const NodeInput = z
  .object({
    clientFeatures: z.array(z.string()).optional(),
    cluster: z.string().optional(),
    dynamicParameters: z.record(z.string(), ContextParamsInput).optional(),
    extensions: z.array(ExtensionInput).optional(),
    id: z.string().optional(),
    listeningAddresses: z.array(AddressInput).optional(),
    locality: LocalityInput.optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
    userAgentBuildVersion: BuildVersionInput.optional(),
    userAgentName: z.string().optional(),
    userAgentVersion: z.string().optional(),
  })
  .strict();

const RegexMatcherInput = z
  .object({
    googleRe2: z.object({ maxProgramSize: z.number().int().min(0).optional() }).strict().optional(),
    regex: z.string().optional(),
  })
  .strict();

const StringMatcherInput = z
  .object({
    contains: z.string().optional(),
    exact: z.string().optional(),
    ignoreCase: z.boolean().optional(),
    prefix: z.string().optional(),
    safeRegex: RegexMatcherInput.optional(),
    suffix: z.string().optional(),
  })
  .strict();

const DoubleRangeInput = z
  .object({ end: z.number().optional(), start: z.number().optional() })
  .strict();

const DoubleMatcherInput = z
  .object({ exact: z.number().optional(), range: DoubleRangeInput.optional() })
  .strict();

const ValueMatcherInput: z.ZodType<ValueMatcher> = z.lazy(() =>
  z
    .object({
      boolMatch: z.boolean().optional(),
      doubleMatch: DoubleMatcherInput.optional(),
      listMatch: z.object({ oneOf: ValueMatcherInput.optional() }).strict().optional(),
      nullMatch: z.record(z.string(), z.unknown()).optional(),
      orMatch: z.object({ valueMatchers: z.array(ValueMatcherInput).optional() }).strict().optional(),
      presentMatch: z.boolean().optional(),
      stringMatch: StringMatcherInput.optional(),
    })
    .strict()
);

const StructMatcherInput = z
  .object({
    path: z.array(z.object({ key: z.string().optional() }).strict()).optional(),
    value: ValueMatcherInput.optional(),
  })
  .strict();

const NodeMatcherInput = z
  .object({
    nodeId: StringMatcherInput.optional(),
    nodeMetadatas: z.array(StructMatcherInput).optional(),
  })
  .strict();

export const ClientStatusRequestInput = z
  .object({
    excludeResourceContents: z
      .boolean()
      .optional()
      .describe("When true the server omits resource contents from generic_xds_configs.xds_config."),
    node: NodeInput.optional().describe("The node making the client status discovery request."),
    nodeMatchers: z
      .array(NodeMatcherInput)
      .optional()
      .describe("Management server match criteria identifying clients; matches follow OR semantics."),
  })
  .strict();

export type ClientStatusRequestInput = z.infer<typeof ClientStatusRequestInput>;

export const RequestOptionsInput = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("Google API error format version."),
    accessToken: z.string().min(1).optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Response data format."),
    callback: z.string().min(1).optional().describe("JSONP callback name."),
    fields: z.string().min(1).optional().describe("Partial response field selector."),
    key: z.string().min(1).optional().describe("Google API key."),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
    quotaUser: z.string().max(40).optional().describe("Quota identity for server-side applications."),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol, for example raw or multipart."),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media payloads."),
  })
  .strict();

export type RequestOptionsInput = z.infer<typeof RequestOptionsInput>;

export interface McpToolInput {
  request?: ClientStatusRequestInput;
  options?: RequestOptionsInput;
  client?: {
    baseUrl?: string;
    bearerToken?: string;
    maxRetries?: number;
    timeoutMs?: number;
  };
}

export interface McpTool<TInput extends McpToolInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<ClientStatusResponse>;
}

const ClientOverrideInput = z
  .object({
    baseUrl: z.string().url().optional().describe("Override the API base URL."),
    bearerToken: z.string().min(1).optional().describe("OAuth bearer token sent as an Authorization header."),
    maxRetries: z.number().int().min(0).max(10).optional().describe("Retry budget for 429/5xx responses."),
    timeoutMs: z.number().int().min(1).optional().describe("Per-attempt request timeout in milliseconds."),
  })
  .strict();

const ClientStatusToolInput = z
  .object({
    request: ClientStatusRequestInput.optional().describe("ClientStatusRequest body sent to the API."),
    options: RequestOptionsInput.optional().describe("Google API system query parameters."),
    client: ClientOverrideInput.optional().describe("Per-call SDK client overrides."),
  })
  .strict();

export type ClientStatusToolInput = z.infer<typeof ClientStatusToolInput>;

function clientOptionsFrom(
  defaults: ClientOptions,
  override: ClientStatusToolInput["client"]
): ClientOptions {
  if (!override) return defaults;
  const merged: ClientOptions = { ...defaults };
  if (override.baseUrl !== undefined) merged.baseUrl = override.baseUrl;
  if (override.bearerToken !== undefined) merged.bearerToken = override.bearerToken;
  if (override.maxRetries !== undefined) merged.maxRetries = override.maxRetries;
  if (override.timeoutMs !== undefined) merged.timeoutMs = override.timeoutMs;
  return merged;
}

export function createClientStatusTool(
  options: ClientOptions = {}
): McpTool<ClientStatusToolInput> {
  return {
    name: "trafficdirector_client_status",
    description:
      "Query Google Traffic Director (xDS CSDS) for the status and dumped configuration of the Envoy or gRPC clients identified by node matchers.",
    method: "POST",
    path: "/v3/discovery:client_status",
    operationId: "trafficdirector.discovery.client_status",
    inputSchema: ClientStatusToolInput,
    handler: async (input: ClientStatusToolInput): Promise<ClientStatusResponse> => {
      const parsed = ClientStatusToolInput.parse(input);
      const client = new TrafficDirectorClient(clientOptionsFrom(options, parsed.client));
      const request: ClientStatusRequest = parsed.request ?? {};
      const requestOptions: RequestOptions = parsed.options ?? {};
      return client.clientStatus(request, requestOptions);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ClientStatusToolInput>[] = [createClientStatusTool()];

export function findTool(name: string): McpTool<ClientStatusToolInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
