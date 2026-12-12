/**
 * Shared surface types of the Azure Database for MariaDB SDK: constructor
 * options, per-call options and the path/query parameters of every operation.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for the client. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxRetryDelayMs?: number;
  fetch?: FetchLike;
}

/** Path parameters identifying a subscription-scoped collection. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters identifying a server-scoped collection. */
export interface ServerParams extends SubscriptionParams {
  resourceGroupName: string;
  serverName: string;
}

/** Path parameters identifying a single named child resource of a server. */
export interface ServerChildParams extends ServerParams {
  resourceName: string;
}

/** Union of every parameter accepted by any operation of this SDK. */
export interface Params extends Partial<ServerChildParams> {
  locationName?: string;
  operationId?: string;
  queryIds?: readonly string[];
  sessionId?: string;
  databaseName?: string;
  body?: unknown;
}

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
