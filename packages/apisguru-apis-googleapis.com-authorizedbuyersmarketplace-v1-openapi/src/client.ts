/**
 * Zero-dependency TypeScript SDK for the Authorized Buyers Marketplace API
 * (`apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one tuple of a table; a single generic request path
 * drives all of them.
 */
import { buildUrl, buildUrlString, pathKeys } from "./buildurl.part";
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import {
  ApiError,
  MAX_PAYLOAD_BYTES,
  MAX_RESPONSE_BYTES,
  RETRYABLE_STATUS,
  abortError,
  assertSafePayload,
  byteLength,
  parseBody,
  sanitizeHeader,
  sleep,
} from "./http";
import type { EndpointRow, EndpointSpec, PathParams, QueryValue } from "./row";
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

export type { EndpointRow, EndpointSpec, PathParams, QueryValue };
export { PLACEHOLDER, pathKeys } from "./buildurl.part";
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

/** Shared prefix of every operationId in the OpenAPI document. */
export const OP_PREFIX = "authorizedbuyersmarketplace.buyers.";

/** Every operation of the OpenAPI document, in document order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2];

/** 100% of the operations defined in the OpenAPI document (27 endpoints). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, suffix]) => ({
  method,
  path,
  operationId: OP_PREFIX + suffix,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Query-string parameters of one call. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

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

const ACCEPT_ONLY: Readonly<Record<string, string>> = Object.freeze({ Accept: "application/json" });
const ACCEPT_JSON: Readonly<Record<string, string>> = Object.freeze({
  Accept: "application/json",
  "Content-Type": "application/json",
});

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
  private readonly headerList: readonly (readonly [string, string])[];
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headerList = Object.entries(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand `{param}` placeholders and build a same-origin URL. */
  buildUrl(path: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    return buildUrl(this.baseUrl, path, pathParams, query);
  }

  /** Serialized form of {@link buildUrl}, allocated only when needed. */
  buildUrlString(path: string, pathParams: PathParams = {}, query: QueryParams = {}): string {
    return buildUrlString(this.baseUrl, path, pathParams, query);
  }

  /**
   * Dispatch one table row. `params` is either the full path-parameter map or
   * the single value of a one-parameter path. For body-carrying methods the
   * arguments are `(params, body, query, options)`; for `GET`/`DELETE` they are
   * `(params, query, options)`.
   */
  call<T>(row: EndpointRow, params: PathParams | string, a?: unknown, b?: unknown, c?: unknown): Promise<T> {
    const read = row[0].charCodeAt(0) !== 80;
    const options = (read ? b : c) as RequestOptions | undefined;
    const pathParams = typeof params === "string" ? { [pathKeys(row[1])[0] ?? ""]: params } : params;
    return this.request<T>(row[0], row[1], {
      pathParams,
      query: (read ? a : b) as QueryParams | undefined,
      body: read ? undefined : a,
      signal: options?.signal,
    });
  }

  /** Low-level typed request used by every SDK method and MCP tool. */
  async request<T>(method: string, path: string, call: CallOptions = {}): Promise<T> {
    const signal = call.signal;
    if (signal !== undefined && signal.aborted) {
      throw abortError();
    }
    const url = buildUrlString(this.baseUrl, path, call.pathParams, call.query);
    let payload: string | undefined;
    if (call.body !== undefined) {
      assertSafePayload(call.body);
      payload = JSON.stringify(call.body);
      if (byteLength(payload) > MAX_PAYLOAD_BYTES) {
        throw new Error("Request payload too large");
      }
    }
    let headers: Readonly<Record<string, string>>;
    if (this.headerList.length === 0) {
      headers = payload === undefined ? ACCEPT_ONLY : ACCEPT_JSON;
    } else {
      const merged: Record<string, string> = { Accept: "application/json" };
      for (const [key, value] of this.headerList) {
        const safe = sanitizeHeader(key, value);
        merged[safe.name] = safe.value;
      }
      if (payload !== undefined) {
        merged["Content-Type"] = "application/json";
      }
      headers = merged;
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: signal === undefined ? controller.signal : AbortSignal.any([signal, controller.signal]),
        });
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
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal !== undefined && signal.aborted) {
          throw abortError();
        }
        if (attempt === this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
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
  prototype[row[3]] = function (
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
