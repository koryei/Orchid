/**
 * Request parameters and constructor options shared by the Data Box Edge SDK,
 * its hardened client and the MCP server.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller-provided cancellation signal, forwarded to the request. */
  signal?: AbortSignal;
}

/** Options for list operations exposing the OData `$expand` query parameter. */
export interface ExpandListOptions extends RequestOptions {
  expand?: string;
}

/** Options for list operations exposing the OData `$filter` query parameter. */
export interface FilterListOptions extends RequestOptions {
  filter?: string;
}

/** Path and query parameters addressing a subscription-scoped endpoint. */
export interface SubscriptionParams extends RequestOptions {
  subscriptionId?: string;
}

/** Path and query parameters addressing a resource-group-scoped endpoint. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName?: string;
}

/** Path parameters addressing a single device. */
export interface DeviceParams extends ResourceGroupParams {
  deviceName: string;
}

/** Path parameters addressing a named child resource of a device. */
export interface NamedDeviceParams extends DeviceParams {
  name: string;
}

/** Path parameters addressing a storage account of a device. */
export interface StorageAccountParams extends DeviceParams {
  storageAccountName: string;
}

/** Path parameters addressing a container inside a storage account. */
export interface ContainerParams extends StorageAccountParams {
  containerName: string;
}

/** Union of every path/query parameter the API templates can reference. */
export interface PathParams extends RequestOptions {
  subscriptionId?: string;
  resourceGroupName?: string;
  deviceName?: string;
  name?: string;
  storageAccountName?: string;
  containerName?: string;
  expand?: string;
  filter?: string;
  body?: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure resource-manager API version (default `2019-08-01`). */
  apiVersion?: string;
  /** Default subscription id substituted into path templates. */
  subscriptionId?: string;
  /** Default resource group substituted into path templates. */
  resourceGroupName?: string;
  /** OAuth2 bearer token sent as the `Authorization` header. */
  bearerToken?: string;
  /** Single-flight OAuth token provider; concurrent callers share one refresh. */
  tokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, 401 refreshes and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}
