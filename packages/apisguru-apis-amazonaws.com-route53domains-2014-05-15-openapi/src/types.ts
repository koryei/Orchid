/**
 * Public TypeScript surface of the Route 53 Domains SDK.
 *
 * These are type-only declarations: they are erased at build time, so they cost
 * nothing in the shipped bundle while still describing the wire shapes.
 */
import type { OperationName } from "./operations";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/**
 * Permissive shape of a JSON response body.
 *
 * Fields are `unknown` on purpose: the AWS JSON protocol returns a different
 * document per operation, so callers narrow what they read instead of trusting
 * a generated type per endpoint.
 */
export interface ApiResult {
  [key: string]: unknown;
}

/** Shape of one entry of `SDK_ENDPOINTS`. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for `Route53DomainsClient`. */
export interface Route53DomainsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** One method per OpenAPI operation, named after the lower-camel operation id. */
export type SdkMethods = {
  [K in OperationName as Uncapitalize<K>]: (
    body?: JsonObject,
    options?: RequestOptions
  ) => Promise<ApiResult>;
};

/** Body accepted by `renewDomain`: the domain and the year it expires. */
export type RenewDomainRequest = JsonObject & {
  DomainName?: string;
  DurationInYears?: number;
  CurrentExpiryYear?: number;
};

/** Body accepted by `checkDomainAvailability`: the domain and an optional language code. */
export type CheckDomainAvailabilityRequest = JsonObject & {
  DomainName?: string;
  IdnLangCode?: string;
};
