/**
 * Public types of the Azure Virtual Network Gateway SDK.
 *
 * They mirror the schemas of the OpenAPI document and are shared by the SDK
 * client, the MCP server and the generated Zod input schemas.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-07-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to a server supplied `Retry-After` hint (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /**
   * Bearer token provider invoked before every attempt. Concurrent callers share
   * a single in-flight refresh (mutex) and the token is never echoed in errors.
   */
  getAccessToken?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Subscription-scoped selector. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Resource-group-scoped selector. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Selector for a virtual network gateway connection. */
export interface ConnectionParams extends ResourceGroupParams {
  virtualNetworkGatewayConnectionName: string;
}

/** Selector for a virtual network gateway. */
export interface VirtualNetworkGatewayParams extends ResourceGroupParams {
  virtualNetworkGatewayName: string;
}

/** Selector for a local network gateway. */
export interface LocalNetworkGatewayParams extends ResourceGroupParams {
  localNetworkGatewayName: string;
}

/** Any selector: the resource name is resolved from whichever one is present. */
export interface Selector extends ResourceGroupParams {
  virtualNetworkGatewayConnectionName?: string;
  virtualNetworkGatewayName?: string;
  localNetworkGatewayName?: string;
}

/** One route: `[method, path suffix after ARM, operationId, returns text?]`. */
export type Route = readonly [method: string, suffix: string, operationId: string, returnsText?: boolean];

/** Parsed tool input bag (validated by the row's Zod schema). */
export type ToolInput = Record<string, unknown>;
