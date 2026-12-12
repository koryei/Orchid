/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-01-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact route table and the typed method surface is
 * generated from it at load time; the request pipeline itself is shared through
 * `@factory/core`, which keeps the minified bundle tiny.
 */
import {
  DirectApiError,
  buildOriginUrl,
  sendDirectRequest,
  type DirectClientConfig,
  type DirectResponse,
} from "@factory/core/direct-request";
import { watcherParamNames } from "@factory/core/network-watcher-params";
import { pathParamsOf } from "./part-call";
import type {
  ClientOptions,
  EndpointSpec,
  MethodName,
  OperationMeta,
  Params,
  PathParams,
  RequestOptions,
} from "./types";

export * from "./types";

/** Error thrown for non-2xx responses or malformed payloads. */
export const ApiError = DirectApiError;

const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}`;
const W = `${G}/providers/Microsoft.Network/networkWatchers`;
const N = `${W}/{networkWatcherName}`;
const C = `${N}/connectionMonitors/{connectionMonitorName}`;
const P = `${N}/packetCaptures/{packetCaptureName}`;

/** Compact route table: `verb|path template|operationId`, one row per OpenAPI operation. */
const TABLE: readonly string[] = [
  `GET|${S}/providers/Microsoft.Network/networkWatchers|NetworkWatchers_ListAll`,
  `GET|${W}|NetworkWatchers_List`,
  `DELETE|${N}|NetworkWatchers_Delete`,
  `GET|${N}|NetworkWatchers_Get`,
  `PATCH|${N}|NetworkWatchers_UpdateTags`,
  `PUT|${N}|NetworkWatchers_CreateOrUpdate`,
  `POST|${N}/availableProvidersList|NetworkWatchers_ListAvailableProviders`,
  `POST|${N}/azureReachabilityReport|NetworkWatchers_GetAzureReachabilityReport`,
  `POST|${N}/configureFlowLog|NetworkWatchers_SetFlowLogConfiguration`,
  `GET|${N}/connectionMonitors|ConnectionMonitors_List`,
  `DELETE|${C}|ConnectionMonitors_Delete`,
  `GET|${C}|ConnectionMonitors_Get`,
  `PUT|${C}|ConnectionMonitors_CreateOrUpdate`,
  `POST|${C}/query|ConnectionMonitors_Query`,
  `POST|${C}/start|ConnectionMonitors_Start`,
  `POST|${C}/stop|ConnectionMonitors_Stop`,
  `POST|${N}/connectivityCheck|NetworkWatchers_CheckConnectivity`,
  `POST|${N}/ipFlowVerify|NetworkWatchers_VerifyIPFlow`,
  `POST|${N}/nextHop|NetworkWatchers_GetNextHop`,
  `GET|${N}/packetCaptures|PacketCaptures_List`,
  `DELETE|${P}|PacketCaptures_Delete`,
  `GET|${P}|PacketCaptures_Get`,
  `PUT|${P}|PacketCaptures_Create`,
  `POST|${P}/queryStatus|PacketCaptures_GetStatus`,
  `POST|${P}/stop|PacketCaptures_Stop`,
  `POST|${N}/queryFlowLogStatus|NetworkWatchers_GetFlowLogStatus`,
  `POST|${N}/queryTroubleshootResult|NetworkWatchers_GetTroubleshootingResult`,
  `POST|${N}/securityGroupView|NetworkWatchers_GetVMSecurityRules`,
  `POST|${N}/topology|NetworkWatchers_GetTopology`,
  `POST|${N}/troubleshoot|NetworkWatchers_GetTroubleshooting`,
];

/** Verbs that carry a JSON request body for this API. */
const BODY_VERBS = new Set<string>(["PUT", "PATCH"]);

/** Operations whose POST variant also accepts a JSON request body. */
const BODY_IDS = new Set<string>([
  "NetworkWatchers_ListAvailableProviders",
  "NetworkWatchers_GetAzureReachabilityReport",
  "NetworkWatchers_SetFlowLogConfiguration",
  "NetworkWatchers_CheckConnectivity",
  "NetworkWatchers_VerifyIPFlow",
  "NetworkWatchers_GetNextHop",
  "NetworkWatchers_GetFlowLogStatus",
  "NetworkWatchers_GetTroubleshootingResult",
  "NetworkWatchers_GetVMSecurityRules",
  "NetworkWatchers_GetTopology",
  "NetworkWatchers_GetTroubleshooting",
]);

/** `NetworkWatchers_ListAll` -> `networkWatchersListAll`. */
function methodName(operationId: string): MethodName {
  const [group = "", action = ""] = operationId.split("_");
  const head = group.charAt(0).toLowerCase() + group.slice(1);
  const tail = action.charAt(0).toUpperCase() + action.slice(1);
  return `${head}${tail}` as MethodName;
}

/** Every operation of the OpenAPI document with its generated method name. */
export const OPERATIONS: readonly OperationMeta[] = TABLE.map((row) => {
  const [method = "", path = "", operationId = ""] = row.split("|");
  return {
    method,
    path,
    operationId,
    hasBody: BODY_VERBS.has(method) || BODY_IDS.has(operationId),
  };
});

const OPERATION_BY_NAME = new Map<string, OperationMeta>(
  OPERATIONS.map((operation) => [methodName(operation.operationId), operation])
);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

/** Look up one operation by its generated method name. */
export function operationFor(name: string): OperationMeta | undefined {
  return OPERATION_BY_NAME.get(name);
}

/** Placeholder names (`subscriptionId`, ...) used by a path template. */
export const pathParamNames = watcherParamNames;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";

/** Generated method surface, merged into {@link OrchidClient} below. */
export type ApiMethods = {
  readonly [Name in MethodName]: (params: Params, options?: RequestOptions) => Promise<unknown>;
};

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const watcher = await client.networkWatchersGet({ subscriptionId: "sub", resourceGroupName: "rg", networkWatcherName: "nw1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly config: DirectClientConfig;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.config = { ...options, baseUrl: this.baseUrl, apiVersion: this.apiVersion };
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}): URL {
    return buildOriginUrl(this.baseUrl, pathTemplate, pathParams);
  }

  /** Invoke one operation from the route table by generated method name. */
  async call(name: MethodName, params: Params = {}, options: RequestOptions = {}): Promise<unknown> {
    const operation = OPERATION_BY_NAME.get(name);
    if (!operation) {
      throw new Error(`Unknown operation: ${name}`);
    }
    const response = await this.request(operation, pathParamsOf(params), params.body, options);
    return response.data;
  }

  private request(
    operation: OperationMeta,
    pathParams: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<DirectResponse> {
    return sendDirectRequest(this.config, operation.method, operation.path, pathParams, body, options);
  }
}

/** The route table is installed on the prototype, so the class also carries its methods. */
export interface OrchidClient extends ApiMethods {}

const CLIENT_PROTO = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const name of OPERATION_BY_NAME.keys()) {
  CLIENT_PROTO[name] = function method(
    this: OrchidClient,
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(name as MethodName, params, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
