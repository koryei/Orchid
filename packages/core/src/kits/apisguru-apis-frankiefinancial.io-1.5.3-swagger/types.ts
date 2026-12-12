/**
 * Shared types for the Frankie Financial compliance SDK and its MCP server.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON object returned by the API. */
export type ApiResult = Record<string, unknown>;

/** A JSON request payload. */
export type RequestBody = Record<string, unknown>;

/** Value accepted as a single query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string map. Array values are serialised comma separated (explode=false). */
export type QueryValues = Record<string, QueryValue | readonly (string | number)[]>;

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `api_key` header. */
  apiKey?: string;
  /** Single-flight API key provider used instead of `apiKey`. */
  apiKeyProvider?: () => Promise<string>;
  /** Default `X-Frankie-CustomerID` header value. */
  customerId?: string;
  /** Default `X-Frankie-CustomerChildID` header value. */
  customerChildId?: string;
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
  customerId?: string;
  customerChildId?: string;
  background?: boolean;
}

/** Payload returned by `GET /ruok`. */
export interface PuppyStatus {
  puppy: boolean;
  commit?: string;
  [key: string]: unknown;
}

/** Arguments of one generic SDK call. */
export interface CallParams {
  path?: Record<string, string | number>;
  query?: QueryValues;
  body?: unknown;
}

/** Params accepted by the business ownership and organisation check calls. */
export type BusinessOwnershipParams = {
  checkType?: string | readonly string[];
  entityCategories?: readonly string[];
  resultLevel?: "summary" | "full";
  validation?: "on" | "off" | "only" | "acn";
  generateReport?: string;
  includeHistorical?: boolean;
  onlyProfile?: boolean;
};

/** Params accepted by the organisation verify call. */
export type BusinessCheckParams = {
  checkType?: string | readonly string[];
  entityCategories?: readonly string[];
  resultLevel?: "summary" | "full";
  generateReport?: string;
};

/** Params accepted by the business reports call. */
export type BusinessReportsParams = {
  reportTypes: string;
};

/** Params accepted by the utility comparison calls. */
export type UtilityCompareParams = {
  planLimit?: number;
};

/** Params accepted by update calls that can disable result invalidation. */
export type UpdateFlagsParams = {
  noInvalidate?: boolean;
};

/** Params accepted by the check-class result update calls. */
export type CheckClassParams = {
  status: string;
  undo?: boolean;
};

/** Params accepted by the entity checks query. */
export type EntityChecksParams = {
  alldata?: boolean;
};

/** Params accepted by the blacklist flag call. */
export type BlacklistParams = {
  set: boolean;
  reason?: string;
  blockedBy?: string;
  attribute?: string;
  originalId?: string;
};

/** Params accepted by the duplicate flag call. */
export type SetFlagParams = {
  set: boolean;
};

/** Params accepted by the watchlist flag call. */
export type WatchlistParams = {
  set: boolean;
  reason?: string;
  comment?: string;
};

/** Params accepted by the entity status call. */
export type EntityStatusParams = {
  set?: "wait" | "fail" | "archived" | "clear" | "inactive";
  risk?: "low" | "medium" | "high" | "unacceptable" | "significant";
  comment?: string;
};

/** Params accepted by the push-to-mobile calls. */
export type PushToMobileParams = {
  nopush?: boolean;
  phase?: number;
};

/** Params accepted by the entity verify call. */
export type EntityVerifyParams = {
  force?: boolean;
  noInvalidate?: boolean;
};

/** Params accepted by the response retrieval call. */
export type RetrieveParams = {
  payload?: "string" | "object";
};

/** Params accepted by the status call. */
export type StatusParams = {
  askingNicely?: boolean;
};
