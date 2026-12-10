/**
 * Zero-dependency TypeScript SDK for the My Business Place Actions API
 * (`apisguru-apis-googleapis.com-mybusinessplaceactions-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/placeActionTypeMetadata", operationId: "mybusinessplaceactions.placeActionTypeMetadata.list" },
  { method: "DELETE", path: "/v1/{name}", operationId: "mybusinessplaceactions.locations.placeActionLinks.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "mybusinessplaceactions.locations.placeActionLinks.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "mybusinessplaceactions.locations.placeActionLinks.patch" },
  { method: "GET", path: "/v1/{parent}/placeActionLinks", operationId: "mybusinessplaceactions.locations.placeActionLinks.list" },
  { method: "POST", path: "/v1/{parent}/placeActionLinks", operationId: "mybusinessplaceactions.locations.placeActionLinks.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Place action type values accepted by the API. */
export type PlaceActionType =
  | "PLACE_ACTION_TYPE_UNSPECIFIED"
  | "APPOINTMENT"
  | "ONLINE_APPOINTMENT"
  | "DINING_RESERVATION"
  | "FOOD_ORDERING"
  | "FOOD_DELIVERY"
  | "FOOD_TAKEOUT"
  | "SHOP_ONLINE";

/** Provider type values reported by the API. */
export type ProviderType = "PROVIDER_TYPE_UNSPECIFIED" | "MERCHANT" | "AGGREGATOR_3P";

/** Represents a place action link and its attributes. */
export interface PlaceActionLink {
  readonly createTime?: string;
  readonly isEditable?: boolean;
  readonly isPreferred?: boolean;
  readonly name?: string;
  readonly placeActionType?: PlaceActionType;
  readonly providerType?: ProviderType;
  readonly updateTime?: string;
  readonly uri?: string;
}

/** Metadata for supported place action types. */
export interface PlaceActionTypeMetadata {
  readonly displayName?: string;
  readonly placeActionType?: PlaceActionType;
}

/** Response message for `placeActionLinks.list`. */
export interface ListPlaceActionLinksResponse {
  readonly nextPageToken?: string;
  readonly placeActionLinks?: readonly PlaceActionLink[];
}

/** Response message for `placeActionTypeMetadata.list`. */
export interface ListPlaceActionTypeMetadataResponse {
  readonly nextPageToken?: string;
  readonly placeActionTypeMetadata?: readonly PlaceActionTypeMetadata[];
}

/** A generic empty message returned by `placeActionLinks.delete`. */
export interface Empty {
  readonly [key: string]: unknown;
}

/** Shared Google API system parameters accepted by every operation. */
export interface SystemParams {
  /** Data format for response: json, media or proto. */
  alt?: "json" | "media" | "proto";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier, up to 40 characters. */
  quotaUser?: string;
  /** JSONP callback name. */
  callback?: string;
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
  /** OAuth access token sent as the `access_token` query parameter. */
  accessToken?: string;
}

/** Parameters accepted by {@link OrchidClient.listPlaceActionTypeMetadata}. */
export interface ListPlaceActionTypeMetadataParams extends SystemParams {
  filter?: string;
  languageCode?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.listPlaceActionLinks}. */
export interface ListPlaceActionLinksParams extends SystemParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.patchPlaceActionLink}. */
export interface PatchPlaceActionLinkParams extends SystemParams {
  updateMask?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth 2.0 access token sent as a bearer credential. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://mybusinessplaceactions.googleapis.com";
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

function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function systemQuery(params: SystemParams, apiKey: string | undefined): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key ?? apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the My Business Place Actions API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const links = await client.listPlaceActionLinks("locations/123");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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
    if (relative.startsWith("//") || relative.split("/").includes("..")) {
      throw new Error("URL path escape blocked (SSRF)");
    }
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

  /** `GET /v1/placeActionTypeMetadata` — available place action types. */
  async listPlaceActionTypeMetadata(
    params: ListPlaceActionTypeMetadataParams = {},
    options: RequestOptions = {}
  ): Promise<ListPlaceActionTypeMetadataResponse> {
    return this.request<ListPlaceActionTypeMetadataResponse>(
      "GET",
      "/v1/placeActionTypeMetadata",
      {
        ...systemQuery(params, this.apiKey),
        filter: params.filter,
        languageCode: params.languageCode,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — get the specified place action link. */
  async getPlaceActionLink(
    name: string,
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<PlaceActionLink> {
    return this.request<PlaceActionLink>(
      "GET",
      `/v1/${encodePathValue(name)}`,
      systemQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `DELETE /v1/{name}` — delete a place action link from a location. */
  async deletePlaceActionLink(
    name: string,
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      `/v1/${encodePathValue(name)}`,
      systemQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — update the specified place action link. */
  async patchPlaceActionLink(
    name: string,
    body: PlaceActionLink,
    params: PatchPlaceActionLinkParams = {},
    options: RequestOptions = {}
  ): Promise<PlaceActionLink> {
    return this.request<PlaceActionLink>(
      "PATCH",
      `/v1/${encodePathValue(name)}`,
      {
        ...systemQuery(params, this.apiKey),
        updateMask: params.updateMask,
      },
      body,
      options
    );
  }

  /** `GET /v1/{parent}/placeActionLinks` — list links for a location. */
  async listPlaceActionLinks(
    parent: string,
    params: ListPlaceActionLinksParams = {},
    options: RequestOptions = {}
  ): Promise<ListPlaceActionLinksResponse> {
    return this.request<ListPlaceActionLinksResponse>(
      "GET",
      `/v1/${encodePathValue(parent)}/placeActionLinks`,
      {
        ...systemQuery(params, this.apiKey),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/placeActionLinks` — create a place action link. */
  async createPlaceActionLink(
    parent: string,
    body: PlaceActionLink,
    params: SystemParams = {},
    options: RequestOptions = {}
  ): Promise<PlaceActionLink> {
    return this.request<PlaceActionLink>(
      "POST",
      `/v1/${encodePathValue(parent)}/placeActionLinks`,
      systemQuery(params, this.apiKey),
      body,
      options
    );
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
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && !url.searchParams.has("access_token")) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
        });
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
