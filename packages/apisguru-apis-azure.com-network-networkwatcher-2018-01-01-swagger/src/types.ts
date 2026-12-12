/**
 * Type surface of the Azure Network Watcher SDK.
 *
 * The OpenAPI data shapes live in `@factory/core` so several packages can
 * share them; this module only adds the client-specific plumbing types, which
 * are erased at build time and cost nothing in the shipped bundle.
 */
import type {
  DirectCallOptions,
  DirectClientConfig,
  TransportFetch,
  TransportPathValue,
} from "@factory/core/direct-request";

export * from "@factory/core/network-watcher-types";
export * from "@factory/core/network-watcher-models";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = TransportFetch;

/** Path parameters accepted by the templated routes. */
export type PathValue = TransportPathValue;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: DirectClientConfig["accessToken"];
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export type RequestOptions = DirectCallOptions;

/** Parameters naming a subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters naming a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters naming a network watcher. */
export interface WatcherParams extends ResourceGroupParams {
  readonly networkWatcherName: string;
}

/** Parameters naming a connection monitor. */
export interface ConnectionMonitorParams extends WatcherParams {
  readonly connectionMonitorName: string;
}

/** Parameters naming a packet capture session. */
export interface PacketCaptureParams extends WatcherParams {
  readonly packetCaptureName: string;
}

/** A parameter object carrying a request body. */
export interface BodyParams<T> {
  readonly body: T;
}

/** Envelope returned by the transport layer. */
export interface ResponseEnvelope<T> {
  readonly status: number;
  readonly data: T;
}

/** Path parameters accepted by a route, keyed by template placeholder. */
export type PathParams = Readonly<Record<string, PathValue>>;

/** Parameters accepted by a generated method: path placeholders plus an optional body. */
export type Params = { readonly body?: unknown } & Readonly<Record<string, unknown>>;

/** Per-operation metadata: verb, path template, operationId and body flag. */
export interface OperationMeta extends EndpointSpec {
  readonly hasBody: boolean;
}

/** Name of one generated SDK method. */
export type MethodName =
  | "networkWatchersListAll"
  | "networkWatchersList"
  | "networkWatchersDelete"
  | "networkWatchersGet"
  | "networkWatchersUpdateTags"
  | "networkWatchersCreateOrUpdate"
  | "networkWatchersListAvailableProviders"
  | "networkWatchersGetAzureReachabilityReport"
  | "networkWatchersSetFlowLogConfiguration"
  | "connectionMonitorsList"
  | "connectionMonitorsDelete"
  | "connectionMonitorsGet"
  | "connectionMonitorsCreateOrUpdate"
  | "connectionMonitorsQuery"
  | "connectionMonitorsStart"
  | "connectionMonitorsStop"
  | "networkWatchersCheckConnectivity"
  | "networkWatchersVerifyIPFlow"
  | "networkWatchersGetNextHop"
  | "packetCapturesList"
  | "packetCapturesDelete"
  | "packetCapturesGet"
  | "packetCapturesCreate"
  | "packetCapturesGetStatus"
  | "packetCapturesStop"
  | "networkWatchersGetFlowLogStatus"
  | "networkWatchersGetTroubleshootingResult"
  | "networkWatchersGetVMSecurityRules"
  | "networkWatchersGetTopology"
  | "networkWatchersGetTroubleshooting";

/** Call signature shared by every generated SDK method. */
export type MethodCall = (params: PathParams & { readonly body?: unknown }, options?: RequestOptions) => Promise<unknown>;

/** The generated method surface of {@link OrchidClient}. */
export type MethodSurface = { readonly [Name in MethodName]: MethodCall };
