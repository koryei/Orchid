/**
 * Shared types of the Amazon CloudFront (2019-03-26) kit.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Supplies and refreshes the bearer token used for authorization. */
export interface TokenProvider {
  /** Returns the currently cached token, or undefined when none is cached. */
  getToken(): string | undefined;
  /** Fetches a fresh token. Never called concurrently by one client. */
  refresh(): Promise<string>;
}

/** One operation of the public surface. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row of the endpoint table: method, documented path, operation id. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Path parameters for operations scoped to a distribution. */
export interface DistributionParams {
  DistributionId: string;
}

/** Path parameters for operations scoped to a distribution invalidation. */
export interface InvalidationParams extends DistributionParams {
  Id: string;
}

/** Path parameters for operations scoped to an origin access identity. */
export interface OriginAccessIdentityParams {
  Id: string;
}

/** Standard `If-Match` precondition for update and delete operations. */
export interface IfMatchParams {
  "If-Match"?: string;
}

/** Query parameters shared by every list operation. */
export interface CommonParams {
  Marker?: string;
  MaxItems?: string;
}
