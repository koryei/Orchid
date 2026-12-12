/**
 * Transport types of the Azure CDN SDK: the fetch subset it depends on, the
 * JSON value model, constructor options and per-call options.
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

/** Any JSON-compatible value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  accessTokenProvider?: () => Promise<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxBodyBytes?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/* ------------------------------------------------------------------ */
/* Operation parameter types                                           */
/* ------------------------------------------------------------------ */

export interface ApiVersionParams {
  apiVersion?: string;
}

export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

export interface ProfileParams extends ResourceGroupParams {
  profileName: string;
}

export interface EndpointParams extends ProfileParams {
  endpointName: string;
}

export interface CustomDomainParams extends EndpointParams {
  customDomainName: string;
}

export interface OriginParams extends EndpointParams {
  originName: string;
}
