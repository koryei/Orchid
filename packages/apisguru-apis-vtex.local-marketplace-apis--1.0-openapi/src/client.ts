/**
 * Zero-dependency TypeScript SDK for the VTEX Marketplace APIs
 * (`apisguru-apis-vtex.local-marketplace-apis--1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import { fillPath } from "./fillPath";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/suggestions", operationId: "Getsuggestions" },
  { method: "GET", path: "/suggestions/configuration", operationId: "Getaccountconfig" },
  { method: "PUT", path: "/suggestions/configuration", operationId: "Saveaccountconfig" },
  {
    method: "GET",
    path: "/suggestions/configuration/autoapproval/toggle",
    operationId: "GetautoApprovevaluefromconfig",
  },
  {
    method: "PUT",
    path: "/suggestions/configuration/autoapproval/toggle",
    operationId: "Saveautoapproveforaccount",
  },
  {
    method: "PUT",
    path: "/suggestions/configuration/autoapproval/toggle/seller/{sellerId}",
    operationId: "Saveautoapproveforaccountseller",
  },
  {
    method: "GET",
    path: "/suggestions/configuration/seller/{sellerId}",
    operationId: "Getselleraccountconfig",
  },
  {
    method: "PUT",
    path: "/suggestions/configuration/seller/{sellerId}",
    operationId: "Putselleraccountconfig",
  },
  { method: "PUT", path: "/suggestions/matches/action/{actionName}", operationId: "MatchMultiple" },
  { method: "DELETE", path: "/suggestions/{sellerId}/{sellerSkuId}", operationId: "DeleteSuggestion" },
  { method: "GET", path: "/suggestions/{sellerId}/{sellerSkuId}", operationId: "GetSuggestion" },
  { method: "PUT", path: "/suggestions/{sellerId}/{sellerSkuId}", operationId: "SaveSuggestion" },
  {
    method: "GET",
    path: "/suggestions/{sellerId}/{sellerskuid}/versions",
    operationId: "GetVersions",
  },
  {
    method: "GET",
    path: "/suggestions/{sellerId}/{sellerskuid}/versions/{version}",
    operationId: "GetSuggestionbyversion",
  },
  {
    method: "PUT",
    path: "/suggestions/{sellerId}/{sellerskuid}/versions/{version}/matches/{matchid}",
    operationId: "Match",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object accepted as a request body. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** App key sent as the `X-VTEX-API-AppKey` header. */
  appKey?: string;
  /** App token sent as the `X-VTEX-API-AppToken` header. */
  appToken?: string;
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
  headers?: Record<string, string>;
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

/** Parameters shared by every operation: the VTEX account name in the query string. */
export interface AccountParam {
  accountName: string;
}

/** Query parameters accepted by `GET /suggestions`. */
export interface SuggestionsListParams extends AccountParam {
  q?: string;
  type?: string;
  seller?: string;
  status?: string;
  hasmapping?: string;
  matcherid?: string;
  _from?: number;
  _to?: number;
}

/** Path parameters identifying one seller SKU suggestion. */
export interface SuggestionParams {
  sellerId: string;
  sellerSkuId: string;
}

/** Path parameters identifying one seller SKU version stream. */
export interface SuggestionVersionParams {
  sellerId: string;
  sellerskuid: string;
}

/** Path parameters identifying one version of a seller SKU suggestion. */
export interface SuggestionVersionIdParams extends SuggestionVersionParams {
  version: string;
}

/** Path parameters identifying one match of a suggestion version. */
export interface MatchParams extends SuggestionVersionIdParams {
  matchid: string;
}

/** Path parameters for the bulk match action endpoint. */
export interface MatchMultipleParams extends AccountParam {
  actionName: string;
}

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the VTEX Marketplace APIs.
 *
 * @example
 * const client = new OrchidClient({ appKey: process.env.VTEX_APP_KEY, appToken: process.env.VTEX_APP_TOKEN });
 * const suggestions = await client.getSuggestions({ accountName: "apiexamples" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly appToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appToken = options.appToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /suggestions` — list every SKU suggestion sent by sellers. */
  async getSuggestions<T = unknown>(
    params: SuggestionsListParams,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/suggestions",
      {
        accountName: params.accountName,
        q: params.q,
        type: params.type,
        seller: params.seller,
        status: params.status,
        hasmapping: params.hasmapping,
        matcherid: params.matcherid,
        _from: params._from,
        _to: params._to,
      },
      undefined,
      options
    );
  }

  /** `GET /suggestions/configuration` — read the account approval settings. */
  async getAccountConfig<T = unknown>(params: AccountParam, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(
      "GET",
      "/suggestions/configuration",
      { accountName: params.accountName },
      undefined,
      options
    );
  }

  /** `PUT /suggestions/configuration` — create or update the account approval settings. */
  async saveAccountConfig<T = unknown>(
    params: AccountParam,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/suggestions/configuration",
      { accountName: params.accountName },
      body,
      options
    );
  }

  /** `GET /suggestions/configuration/autoapproval/toggle` — auto-approve status of the account. */
  async getAutoApproveStatus<T = unknown>(
    params: AccountParam & { sellerId: string },
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      "/suggestions/configuration/autoapproval/toggle",
      { sellerId: params.sellerId, accountName: params.accountName },
      undefined,
      options
    );
  }

  /** `PUT /suggestions/configuration/autoapproval/toggle` — toggle auto-approve for the account. */
  async saveAutoApproveForAccount<T = unknown>(
    params: AccountParam,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      "/suggestions/configuration/autoapproval/toggle",
      { accountName: params.accountName },
      body,
      options
    );
  }

  /** `PUT /suggestions/configuration/autoapproval/toggle/seller/{sellerId}` — toggle auto-approve for one seller. */
  async saveAutoApproveForAccountSeller<T = unknown>(
    params: AccountParam & { sellerId: string },
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath("/suggestions/configuration/autoapproval/toggle/seller/{sellerId}", {
      sellerId: params.sellerId,
    });
    return this.request<T>("PUT", path, { accountName: params.accountName }, body, options);
  }

  /** `GET /suggestions/configuration/seller/{sellerId}` — approval settings of one seller. */
  async getSellerAccountConfig<T = unknown>(
    params: AccountParam & { sellerId: string },
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath("/suggestions/configuration/seller/{sellerId}", { sellerId: params.sellerId });
    return this.request<T>("GET", path, { accountName: params.accountName }, undefined, options);
  }

  /** `PUT /suggestions/configuration/seller/{sellerId}` — save the approval settings of one seller. */
  async putSellerAccountConfig<T = unknown>(
    params: AccountParam & { sellerId: string },
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath("/suggestions/configuration/seller/{sellerId}", { sellerId: params.sellerId });
    return this.request<T>("PUT", path, { accountName: params.accountName }, body, options);
  }

  /** `PUT /suggestions/matches/action/{actionName}` — bulk match up to 25 received SKUs. */
  async matchMultiple<T = unknown>(
    params: MatchMultipleParams,
    body: readonly JsonObject[],
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath("/suggestions/matches/action/{actionName}", {
      actionName: params.actionName,
    });
    return this.request<T>("PUT", path, { accountName: params.accountName }, body, options);
  }

  /** `DELETE /suggestions/{sellerId}/{sellerSkuId}` — delete one SKU suggestion. */
  async deleteSuggestion<T = unknown>(
    params: SuggestionParams,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath("/suggestions/{sellerId}/{sellerSkuId}", params);
    return this.request<T>("DELETE", path, {}, undefined, options);
  }

  /** `GET /suggestions/{sellerId}/{sellerSkuId}` — read one SKU suggestion. */
  async getSuggestion<T = unknown>(params: SuggestionParams, options: RequestOptions = {}): Promise<T> {
    const path = fillPath("/suggestions/{sellerId}/{sellerSkuId}", params);
    return this.request<T>("GET", path, {}, undefined, options);
  }

  /** `PUT /suggestions/{sellerId}/{sellerSkuId}` — send a SKU suggestion to the marketplace. */
  async saveSuggestion<T = unknown>(
    params: SuggestionParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath("/suggestions/{sellerId}/{sellerSkuId}", params);
    return this.request<T>("PUT", path, {}, body, options);
  }

  /** `GET /suggestions/{sellerId}/{sellerskuid}/versions` — every version of one suggestion. */
  async getVersions<T = unknown>(
    params: SuggestionVersionParams,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath("/suggestions/{sellerId}/{sellerskuid}/versions", params);
    return this.request<T>("GET", path, {}, undefined, options);
  }

  /** `GET /suggestions/{sellerId}/{sellerskuid}/versions/{version}` — one version of a suggestion. */
  async getSuggestionByVersion<T = unknown>(
    params: SuggestionVersionIdParams,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath("/suggestions/{sellerId}/{sellerskuid}/versions/{version}", params);
    return this.request<T>("GET", path, {}, undefined, options);
  }

  /** `PUT /suggestions/{sellerId}/{sellerskuid}/versions/{version}/matches/{matchid}` — match one received SKU. */
  async match<T = unknown>(
    params: MatchParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(
      "/suggestions/{sellerId}/{sellerskuid}/versions/{version}/matches/{matchid}",
      params
    );
    return this.request<T>("PUT", path, {}, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/json");
        }
        if (this.appKey !== undefined) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken !== undefined) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
