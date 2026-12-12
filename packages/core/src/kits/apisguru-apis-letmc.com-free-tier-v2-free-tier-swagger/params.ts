/**
 * Client options, transport types and search parameter shapes of the LetMC API
 * v2 free tier SDK.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | ReadonlyArray<string | number>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Holds results from a paged query. */
export interface PagedResults<T> {
  Count?: number;
  Data?: T[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** The client short-name substituted into every `{shortName}` path parameter. */
  shortName?: string;
  /** API key sent in the `ApiKey` header. */
  apiKey?: string;
  /** Resolves the API key lazily; concurrent callers share a single refresh. */
  apiKeyProvider?: () => Promise<string>;
  /** Basic authentication credentials (`Authorization: Basic ...`). */
  basicAuth?: { username: string; password: string };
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
  signal?: AbortSignal;
}

/** Search criteria for advertised tenancies. */
export interface AdvertisedTenancyParams {
  branchID: string;
  offset: number;
  count: number;
  areaID?: string;
  rentMinimum?: number;
  rentMaximum?: number;
  maximumTenants?: number;
  wantSharedProperties?: boolean;
  wantStudentProperties?: boolean;
}

/** Search criteria for advertised tenancies between two dates. */
export interface AdvertisedTenancyBetweenDatesParams extends AdvertisedTenancyParams {
  rangeStartDate: string;
  rangeEndDate: string;
}

/** Search criteria for advertised sales instructions. */
export interface AdvertisedSalesParams {
  branchID: string;
  offset: number;
  count: number;
  onlyDevelopement: boolean;
  onlyInvestements: boolean;
  minimumPrice?: number;
  maximumPrice?: number;
  minimumBeds?: number;
  minimumBathrooms?: number;
  minimumEnsuites?: number;
  minimumToilets?: number;
  minimumReception?: number;
}
