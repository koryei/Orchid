/**
 * Zero-dependency TypeScript SDK for the Authorized Buyers Marketplace API
 * (`apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of a table; a single generic request path drives
 * all of them.
 */
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import {
  ApiError,
  MAX_PAYLOAD_BYTES,
  MAX_QUERY_VALUE_LENGTH,
  MAX_RESPONSE_BYTES,
  RETRYABLE_STATUS,
  abortError,
  assertSafePayload,
  byteLength,
  encodePathParam,
  parseBody,
  sanitizeHeader,
  sleep,
} from "./http";
import type { EndpointSpec } from "./types";
import type {
  AcceptProposalRequest,
  AddCreativeRequest,
  AddNoteRequest,
  AuctionPackage,
  BatchUpdateDealsRequest,
  BatchUpdateDealsResponse,
  Client,
  ClientUser,
  Deal,
  Empty,
  FinalizedDeal,
  JsonObject,
  ListAuctionPackagesResponse,
  ListClientUsersResponse,
  ListClientsResponse,
  ListDealsResponse,
  ListFinalizedDealsResponse,
  ListProposalsResponse,
  ListPublisherProfilesResponse,
  PauseFinalizedDealRequest,
  Proposal,
  PublisherProfile,
  SendRfpRequest,
  SubscribeClientsRequest,
  UnsubscribeClientsRequest,
} from "./types";

export type { EndpointSpec };
export {
  ApiError,
  MAX_NESTING_DEPTH,
  MAX_PAYLOAD_BYTES,
  MAX_QUERY_VALUE_LENGTH,
  MAX_RESPONSE_BYTES,
  abortError,
  assertSafePayload,
  encodePathParam,
  redactSecrets,
  sanitizeHeader,
} from "./http";

/** One table row: an OpenAPI operation plus the SDK method name bound to it. */
export interface EndpointRow extends EndpointSpec {
  readonly name: string;
}

/** Every operation of the OpenAPI document, in document order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2];

/** 100% of the operations defined in the OpenAPI document (27 endpoints). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters of one call. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Path parameters of one call, keyed by the `{placeholder}` name. */
export type PathParams = Readonly<Record<string, string>>;

/** Google API "system parameters" accepted by every operation. */
export interface CommonQuery {
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** Pagination parameters shared by every `list` operation. */
export interface PageQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options for the low-level {@link AuthorizedBuyersMarketplaceClient.request}. */
export interface CallOptions extends RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
}

/** Constructor options for {@link AuthorizedBuyersMarketplaceClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://authorizedbuyersmarketplace.googleapis.com";

/** camelCase option names mapped to their wire (query-string) names. */
const WIRE_KEYS: Readonly<Record<string, string>> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};

/** `{placeholder}` names of a path template. */
export function pathKeys(path: string): readonly string[] {
  return Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "");
}

/** Map camelCase option names onto their wire names. */
function wireQuery(query: QueryParams | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (query === undefined) {
    return out;
  }
  for (const [key, value] of Object.entries(query)) {
    out[WIRE_KEYS[key] ?? key] = value;
  }
  return out;
}

/** Signature shared by every generated SDK method. */
type EndpointMethod = (params: PathParams | string, a?: unknown, b?: unknown, c?: unknown) => Promise<unknown>;

/**
 * Typed client for the Authorized Buyers Marketplace API.
 *
 * @example
 * const client = new AuthorizedBuyersMarketplaceClient();
 * const page = await client.listProposals("buyers/123");
 */
export class AuthorizedBuyersMarketplaceClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand `{param}` placeholders and build a same-origin URL. */
  buildUrl(path: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    const expanded = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathParam(key, value);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${expanded.startsWith("/") ? expanded : `/${expanded}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      if (text.length > MAX_QUERY_VALUE_LENGTH) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      if (/[\u0000\r\n]/.test(text)) {
        throw new Error(`Invalid control character in query parameter: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /**
   * Dispatch one table row. `params` is either the full path-parameter map or
   * the single value of a one-parameter path. For body-carrying methods the
   * arguments are `(params, body, query, options)`; for `GET`/`DELETE` they are
   * `(params, query, options)`.
   */
  async call<T>(row: EndpointRow, params: PathParams | string, a?: unknown, b?: unknown, c?: unknown): Promise<T> {
    const read = row.method === "GET" || row.method === "DELETE";
    const options = (read ? b : c) as RequestOptions | undefined;
    const pathParams: PathParams = typeof params === "string" ? { [pathKeys(row.path)[0] ?? ""]: params } : params;
    return this.request<T>(row.method, row.path, {
      pathParams,
      query: wireQuery((read ? a : b) as QueryParams | undefined),
      body: read ? undefined : a,
      signal: options?.signal,
    });
  }

  /** Low-level typed request used by every SDK method and MCP tool. */
  async request<T>(method: string, path: string, call: CallOptions = {}): Promise<T> {
    const { signal } = call;
    if (signal?.aborted) {
      throw abortError();
    }
    const url = this.buildUrl(path, call.pathParams, call.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      const safe = sanitizeHeader(key, value);
      headers.set(safe.name, safe.value);
    }
    headers.set("Accept", "application/json");
    let payload: string | undefined;
    if (call.body !== undefined) {
      assertSafePayload(call.body);
      payload = JSON.stringify(call.body);
      if (payload === undefined) {
        throw new Error("Request body is not JSON serializable");
      }
      if (byteLength(payload) > MAX_PAYLOAD_BYTES) {
        throw new Error("Request payload too large");
      }
      headers.set("Content-Type", "application/json");
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError("Response payload too large", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (!RETRYABLE_STATUS.has(response.status) || attempt === this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        await sleep(this.retryDelay(response, attempt));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted) {
          throw abortError();
        }
        if (attempt === this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Named methods generated for every table row (declarations only). */
export interface AuthorizedBuyersMarketplaceClient {
  subscribeClients(auctionPackage: string, body?: SubscribeClientsRequest, common?: CommonQuery, options?: RequestOptions): Promise<AuctionPackage>;
  unsubscribeClients(auctionPackage: string, body?: UnsubscribeClientsRequest, common?: CommonQuery, options?: RequestOptions): Promise<AuctionPackage>;
  sendRfp(buyer: string, body?: SendRfpRequest, common?: CommonQuery, options?: RequestOptions): Promise<Proposal>;
  addCreative(deal: string, body?: AddCreativeRequest, common?: CommonQuery, options?: RequestOptions): Promise<FinalizedDeal>;
  setReadyToServe(deal: string, body?: JsonObject, common?: CommonQuery, options?: RequestOptions): Promise<FinalizedDeal>;
  deleteClientUser(name: string, common?: CommonQuery, options?: RequestOptions): Promise<Empty>;
  getPublisherProfile(name: string, common?: CommonQuery, options?: RequestOptions): Promise<PublisherProfile>;
  patchDeal(name: string, body?: Deal, params?: { readonly updateMask?: string } & CommonQuery, options?: RequestOptions): Promise<Deal>;
  acceptProposal(name: string, body?: AcceptProposalRequest, common?: CommonQuery, options?: RequestOptions): Promise<Proposal>;
  activateClientUser(name: string, body?: JsonObject, common?: CommonQuery, options?: RequestOptions): Promise<ClientUser>;
  deactivateClientUser(name: string, body?: JsonObject, common?: CommonQuery, options?: RequestOptions): Promise<ClientUser>;
  pauseFinalizedDeal(name: string, body?: PauseFinalizedDealRequest, common?: CommonQuery, options?: RequestOptions): Promise<FinalizedDeal>;
  resumeFinalizedDeal(name: string, body?: JsonObject, common?: CommonQuery, options?: RequestOptions): Promise<FinalizedDeal>;
  subscribeAuctionPackage(name: string, body?: JsonObject, common?: CommonQuery, options?: RequestOptions): Promise<AuctionPackage>;
  unsubscribeAuctionPackage(name: string, body?: JsonObject, common?: CommonQuery, options?: RequestOptions): Promise<AuctionPackage>;
  listAuctionPackages(parent: string, params?: PageQuery & CommonQuery, options?: RequestOptions): Promise<ListAuctionPackagesResponse>;
  listClients(parent: string, params?: PageQuery & { readonly filter?: string } & CommonQuery, options?: RequestOptions): Promise<ListClientsResponse>;
  createClient(parent: string, body?: Client, common?: CommonQuery, options?: RequestOptions): Promise<Client>;
  listDeals(parent: string, params?: PageQuery & CommonQuery, options?: RequestOptions): Promise<ListDealsResponse>;
  batchUpdateDeals(parent: string, body?: BatchUpdateDealsRequest, common?: CommonQuery, options?: RequestOptions): Promise<BatchUpdateDealsResponse>;
  listFinalizedDeals(parent: string, params?: PageQuery & { readonly filter?: string; readonly orderBy?: string } & CommonQuery, options?: RequestOptions): Promise<ListFinalizedDealsResponse>;
  listProposals(parent: string, params?: PageQuery & { readonly filter?: string } & CommonQuery, options?: RequestOptions): Promise<ListProposalsResponse>;
  listPublisherProfiles(parent: string, params?: PageQuery & { readonly filter?: string } & CommonQuery, options?: RequestOptions): Promise<ListPublisherProfilesResponse>;
  listClientUsers(parent: string, params?: PageQuery & CommonQuery, options?: RequestOptions): Promise<ListClientUsersResponse>;
  createClientUser(parent: string, body?: ClientUser, common?: CommonQuery, options?: RequestOptions): Promise<ClientUser>;
  addNote(proposal: string, body?: AddNoteRequest, common?: CommonQuery, options?: RequestOptions): Promise<Proposal>;
  cancelNegotiation(proposal: string, body?: JsonObject, common?: CommonQuery, options?: RequestOptions): Promise<Proposal>;
}

const prototype = AuthorizedBuyersMarketplaceClient.prototype as unknown as Record<string, EndpointMethod>;

for (const row of ENDPOINT_ROWS) {
  prototype[row.name] = function (
    this: AuthorizedBuyersMarketplaceClient,
    params: PathParams | string,
    a?: unknown,
    b?: unknown,
    c?: unknown
  ): Promise<unknown> {
    return this.call(row, params, a, b, c);
  };
}

/** Convenience factory mirroring `new AuthorizedBuyersMarketplaceClient(options)`. */
export function createClient(options: ClientOptions = {}): AuthorizedBuyersMarketplaceClient {
  return new AuthorizedBuyersMarketplaceClient(options);
}
