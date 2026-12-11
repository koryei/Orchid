/**
 * Public types of the Azure API Management Identity Provider SDK.
 *
 * Kept separate from the client so the zero-dependency surface stays small.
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

/** Identity provider configuration returned by the service. */
export interface IdentityProviderContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly identityProviderType?: string;
  readonly allowedTenants?: readonly string[];
  readonly authority?: string;
  readonly signinTenant?: string;
  readonly passwordResetPolicyName?: string;
  readonly profileEditingPolicyName?: string;
  readonly signinPolicyName?: string;
  readonly signupPolicyName?: string;
}

/** Create or update payload for an identity provider. */
export interface IdentityProviderCreateContract {
  readonly clientId: string;
  readonly clientSecret?: string;
  readonly identityProviderType: string;
  readonly allowedTenants?: readonly string[];
  readonly authority?: string;
  readonly signinTenant?: string;
  readonly passwordResetPolicyName?: string;
  readonly profileEditingPolicyName?: string;
  readonly signinPolicyName?: string;
  readonly signupPolicyName?: string;
}

/** Partial update payload for an identity provider. */
export interface IdentityProviderUpdateParameters {
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly allowedTenants?: readonly string[];
  readonly authority?: string;
  readonly signinTenant?: string;
  readonly passwordResetPolicyName?: string;
  readonly profileEditingPolicyName?: string;
  readonly signinPolicyName?: string;
  readonly signupPolicyName?: string;
}

/** Paged list of identity providers. */
export interface IdentityProviderList {
  readonly value?: readonly IdentityProviderContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Client secret of an identity provider. */
export interface ClientSecretContract {
  readonly clientSecret?: string;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2023-05-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Resource scope shared by every identity provider call. */
export interface IdentityProviderScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Resource scope of a single identity provider. */
export interface IdentityProviderRef extends IdentityProviderScope {
  readonly identityProviderName: string;
}

/** Options of the update call. */
export interface UpdateOptions extends RequestOptions {
  /** `If-Match` validator, required by the service. */
  readonly ifMatch?: string;
}

/** Options of the create-or-update call. */
export interface CreateOrUpdateOptions extends RequestOptions {
  /** Optional `If-Match` validator. */
  readonly ifMatch?: string;
}

/** Options of the list call. */
export interface ListOptions extends RequestOptions {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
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
