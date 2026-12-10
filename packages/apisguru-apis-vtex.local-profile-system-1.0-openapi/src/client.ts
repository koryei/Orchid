/**
 * Zero-dependency TypeScript SDK for the VTEX Profile System API
 * (`apisguru-apis-vtex.local-profile-system-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROFILES = "/api/storage/profile-system/profiles";
const PROSPECTS = "/api/storage/profile-system/prospects";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: PROFILES, operationId: "CreateClientProfile" },
  { method: "PUT", path: `${PROFILES}/schema`, operationId: "CreateOrUpdateProfileSchema" },
  { method: "DELETE", path: `${PROFILES}/{profileId}`, operationId: "DeleteClientProfile" },
  { method: "GET", path: `${PROFILES}/{profileId}`, operationId: "GetProfile" },
  { method: "PATCH", path: `${PROFILES}/{profileId}`, operationId: "UpdateClientProfile" },
  { method: "GET", path: `${PROFILES}/{profileId}/addresses`, operationId: "GetClientAddresses" },
  { method: "POST", path: `${PROFILES}/{profileId}/addresses`, operationId: "CreateClientAddress" },
  {
    method: "GET",
    path: `${PROFILES}/{profileId}/addresses/unmask`,
    operationId: "GetUnmaskedClientAddresses",
  },
  {
    method: "DELETE",
    path: `${PROFILES}/{profileId}/addresses/{addressId}`,
    operationId: "DeleteAddress",
  },
  {
    method: "GET",
    path: `${PROFILES}/{profileId}/addresses/{addressId}`,
    operationId: "GetAddress",
  },
  {
    method: "PATCH",
    path: `${PROFILES}/{profileId}/addresses/{addressId}`,
    operationId: "UpdateClientAddress",
  },
  {
    method: "GET",
    path: `${PROFILES}/{profileId}/addresses/{addressId}/unmask`,
    operationId: "GetUnmaskedAddress",
  },
  {
    method: "GET",
    path: `${PROFILES}/{profileId}/addresses/{addressId}/versions/{addressVersionId}`,
    operationId: "GetAddressByVersion",
  },
  {
    method: "GET",
    path: `${PROFILES}/{profileId}/addresses/{addressId}/versions/{addressVersionId}/unmask`,
    operationId: "GetUnmaskedAddressByVersion",
  },
  {
    method: "DELETE",
    path: `${PROFILES}/{profileId}/purchase-info`,
    operationId: "DeletePurchaseInformation",
  },
  {
    method: "GET",
    path: `${PROFILES}/{profileId}/purchase-info`,
    operationId: "GetPurchaseInformation",
  },
  {
    method: "PATCH",
    path: `${PROFILES}/{profileId}/purchase-info`,
    operationId: "UpdatePurchaseInformation",
  },
  {
    method: "POST",
    path: `${PROFILES}/{profileId}/purchase-info`,
    operationId: "CreatePurchaseInformation",
  },
  {
    method: "GET",
    path: `${PROFILES}/{profileId}/purchase-info/unmask`,
    operationId: "GetUnmaskedPurchaseInformation",
  },
  { method: "GET", path: `${PROFILES}/{profileId}/unmask`, operationId: "GetUnmaskedProfile" },
  {
    method: "GET",
    path: `${PROFILES}/{profileId}/versions/{profileVersionId}`,
    operationId: "GetProfileByVersion",
  },
  {
    method: "GET",
    path: `${PROFILES}/{profileId}/versions/{profileVersionId}/unmask`,
    operationId: "GetUnmaskedProfileByVersion",
  },
  { method: "POST", path: PROSPECTS, operationId: "CreateProspect" },
  { method: "DELETE", path: `${PROSPECTS}/{prospectId}`, operationId: "DeleteProspect" },
  { method: "GET", path: `${PROSPECTS}/{prospectId}`, operationId: "GetProspect" },
  { method: "PATCH", path: `${PROSPECTS}/{prospectId}`, operationId: "UpdateProspect" },
  { method: "GET", path: `${PROSPECTS}/{prospectId}/unmask`, operationId: "GetUnmaskedProspect" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Record<string, string>;

/** Arbitrary JSON payload accepted by the write operations. */
export type JsonValue = unknown;

/** Client profile document (fields are customizable per account schema). */
export interface Profile {
  readonly id?: string;
  readonly document?: Readonly<Record<string, JsonValue>>;
  readonly meta?: Readonly<Record<string, JsonValue>>;
}

/** Client address document (fields are customizable per account schema). */
export interface Address {
  readonly id?: string;
  readonly document?: Readonly<Record<string, JsonValue>>;
  readonly meta?: Readonly<Record<string, JsonValue>>;
}

/** Prospect document (fields are customizable per account schema). */
export interface Prospect {
  readonly id?: string;
  readonly document?: Readonly<Record<string, JsonValue>>;
  readonly meta?: Readonly<Record<string, JsonValue>>;
}

/** Metadata written alongside every stored document. */
export interface DocumentMeta {
  readonly author?: string;
  readonly creationDate?: string;
  readonly lastUpdateDate?: string;
  readonly version?: string;
}

/** Profile schema definition managed by `PUT /profiles/schema`. */
export interface ProfileSchema {
  readonly title: string;
  readonly type: string;
  readonly description: string;
  readonly required: readonly string[];
  readonly properties: Readonly<Record<string, JsonValue>>;
  readonly version?: number;
  readonly documentTTL?: number;
}

/** Query parameters shared by the profile-scoped operations. */
export interface ProfileQuery {
  /** Field of the profile used as `profileId`, e.g. `email` or `document`. */
  alternativeKey?: string;
  /** Time to live, in days, of the created or updated document. */
  ttl?: number;
}

/** Query parameters accepted by the unmask operations. */
export interface UnmaskQuery {
  /** Reason for requesting unmasked data. */
  reason?: string;
  /** Identification of the unmasked information requester. */
  onBehalfOf?: string;
  alternativeKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX application key sent as the `X-VTEX-API-AppKey` header. */
  appKey?: string;
  /** VTEX application token sent as the `X-VTEX-API-AppToken` header. */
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

function fillPath(template: string, params: PathParams): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
  if (filled.includes("..")) {
    throw new Error("Path traversal detected in path parameters");
  }
  return filled;
}

/**
 * Typed client for the VTEX Profile System API.
 *
 * @example
 * const client = new OrchidClient({ appKey, appToken });
 * const profile = await client.getProfile("70caf394-8534-447e-a0ca-1803c669c771");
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

  /** `POST /profiles` — create a new client profile. */
  async createClientProfile(
    body: JsonValue,
    query: { ttl?: number } = {},
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request<Profile>("POST", PROFILES, { ttl: query.ttl }, body, options);
  }

  /** `PUT /profiles/schema` — create or replace the account profile schema. */
  async createOrUpdateProfileSchema(
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<ProfileSchema> {
    return this.request<ProfileSchema>("PUT", `${PROFILES}/schema`, {}, body, options);
  }

  /** `DELETE /profiles/{profileId}` — delete a client profile. */
  async deleteClientProfile(
    profileId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `${PROFILES}/{profileId}`, {}, undefined, options, {
      profileId,
    });
  }

  /** `GET /profiles/{profileId}` — masked client profile. */
  async getProfile(
    profileId: string,
    query: ProfileQuery = {},
    options: RequestOptions = {}
  ): Promise<Profile[]> {
    return this.request<Profile[]>(
      "GET",
      `${PROFILES}/{profileId}`,
      { alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId }
    );
  }

  /** `PATCH /profiles/{profileId}` — update one or more profile fields. */
  async updateClientProfile(
    profileId: string,
    body: JsonValue,
    query: ProfileQuery = {},
    options: RequestOptions = {}
  ): Promise<Profile> {
    return this.request<Profile>(
      "PATCH",
      `${PROFILES}/{profileId}`,
      { alternativeKey: query.alternativeKey, ttl: query.ttl },
      body,
      options,
      { profileId }
    );
  }

  /** `GET /profiles/{profileId}/unmask` — unmasked client profile. */
  async getUnmaskedProfile(
    profileId: string,
    query: UnmaskQuery = {},
    options: RequestOptions = {}
  ): Promise<Profile[]> {
    return this.request<Profile[]>(
      "GET",
      `${PROFILES}/{profileId}/unmask`,
      { reason: query.reason, onBehalfOf: query.onBehalfOf, alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId }
    );
  }

  /** `GET /profiles/{profileId}/versions/{profileVersionId}` — masked profile version. */
  async getProfileByVersion(
    profileId: string,
    profileVersionId: string,
    options: RequestOptions = {}
  ): Promise<Profile[]> {
    return this.request<Profile[]>(
      "GET",
      `${PROFILES}/{profileId}/versions/{profileVersionId}`,
      {},
      undefined,
      options,
      { profileId, profileVersionId }
    );
  }

  /** `GET /profiles/{profileId}/versions/{profileVersionId}/unmask` — unmasked profile version. */
  async getUnmaskedProfileByVersion(
    profileId: string,
    profileVersionId: string,
    query: { reason?: string } = {},
    options: RequestOptions = {}
  ): Promise<Profile[]> {
    return this.request<Profile[]>(
      "GET",
      `${PROFILES}/{profileId}/versions/{profileVersionId}/unmask`,
      { reason: query.reason },
      undefined,
      options,
      { profileId, profileVersionId }
    );
  }

  /** `GET /profiles/{profileId}/addresses` — masked addresses of a client. */
  async getClientAddresses(
    profileId: string,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<Address[]> {
    return this.request<Address[]>(
      "GET",
      `${PROFILES}/{profileId}/addresses`,
      { alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId }
    );
  }

  /** `POST /profiles/{profileId}/addresses` — create an address for a client. */
  async createClientAddress(
    profileId: string,
    body: JsonValue,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<Address> {
    return this.request<Address>(
      "POST",
      `${PROFILES}/{profileId}/addresses`,
      { alternativeKey: query.alternativeKey },
      body,
      options,
      { profileId }
    );
  }

  /** `GET /profiles/{profileId}/addresses/unmask` — unmasked addresses of a client. */
  async getUnmaskedClientAddresses(
    profileId: string,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<Address[]> {
    return this.request<Address[]>(
      "GET",
      `${PROFILES}/{profileId}/addresses/unmask`,
      { alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId }
    );
  }

  /** `GET /profiles/{profileId}/addresses/{addressId}` — masked address. */
  async getAddress(
    profileId: string,
    addressId: string,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<Address> {
    return this.request<Address>(
      "GET",
      `${PROFILES}/{profileId}/addresses/{addressId}`,
      { alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId, addressId }
    );
  }

  /** `PATCH /profiles/{profileId}/addresses/{addressId}` — update an address. */
  async updateClientAddress(
    profileId: string,
    addressId: string,
    body: JsonValue,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<Address> {
    return this.request<Address>(
      "PATCH",
      `${PROFILES}/{profileId}/addresses/{addressId}`,
      { alternativeKey: query.alternativeKey },
      body,
      options,
      { profileId, addressId }
    );
  }

  /** `DELETE /profiles/{profileId}/addresses/{addressId}` — delete an address. */
  async deleteAddress(
    profileId: string,
    addressId: string,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${PROFILES}/{profileId}/addresses/{addressId}`,
      { alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId, addressId }
    );
  }

  /** `GET /profiles/{profileId}/addresses/{addressId}/unmask` — unmasked address. */
  async getUnmaskedAddress(
    profileId: string,
    addressId: string,
    query: UnmaskQuery = {},
    options: RequestOptions = {}
  ): Promise<Address> {
    return this.request<Address>(
      "GET",
      `${PROFILES}/{profileId}/addresses/{addressId}/unmask`,
      { reason: query.reason, onBehalfOf: query.onBehalfOf, alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId, addressId }
    );
  }

  /** `GET /profiles/{profileId}/addresses/{addressId}/versions/{addressVersionId}` */
  async getAddressByVersion(
    profileId: string,
    addressId: string,
    addressVersionId: string,
    query: UnmaskQuery = {},
    options: RequestOptions = {}
  ): Promise<Address> {
    return this.request<Address>(
      "GET",
      `${PROFILES}/{profileId}/addresses/{addressId}/versions/{addressVersionId}`,
      { reason: query.reason, onBehalfOf: query.onBehalfOf, alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId, addressId, addressVersionId }
    );
  }

  /** `GET /profiles/{profileId}/addresses/{addressId}/versions/{addressVersionId}/unmask` */
  async getUnmaskedAddressByVersion(
    profileId: string,
    addressId: string,
    addressVersionId: string,
    query: UnmaskQuery = {},
    options: RequestOptions = {}
  ): Promise<Address> {
    return this.request<Address>(
      "GET",
      `${PROFILES}/{profileId}/addresses/{addressId}/versions/{addressVersionId}/unmask`,
      { reason: query.reason, onBehalfOf: query.onBehalfOf, alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId, addressId, addressVersionId }
    );
  }

  /** `GET /profiles/{profileId}/purchase-info` — masked purchase information. */
  async getPurchaseInformation(
    profileId: string,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown[]> {
    return this.request<unknown[]>(
      "GET",
      `${PROFILES}/{profileId}/purchase-info`,
      { alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId }
    );
  }

  /** `PATCH /profiles/{profileId}/purchase-info` — update purchase information. */
  async updatePurchaseInformation(
    profileId: string,
    body: JsonValue,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "PATCH",
      `${PROFILES}/{profileId}/purchase-info`,
      { alternativeKey: query.alternativeKey },
      body,
      options,
      { profileId }
    );
  }

  /** `POST /profiles/{profileId}/purchase-info` — create purchase information. */
  async createPurchaseInformation(
    profileId: string,
    body: JsonValue,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${PROFILES}/{profileId}/purchase-info`,
      { alternativeKey: query.alternativeKey },
      body,
      options,
      { profileId }
    );
  }

  /** `DELETE /profiles/{profileId}/purchase-info` — delete purchase information. */
  async deletePurchaseInformation(
    profileId: string,
    query: { alternativeKey?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${PROFILES}/{profileId}/purchase-info`,
      { alternativeKey: query.alternativeKey },
      undefined,
      options,
      { profileId }
    );
  }

  /** `GET /profiles/{profileId}/purchase-info/unmask` — unmasked purchase information. */
  async getUnmaskedPurchaseInformation(
    profileId: string,
    query: { reason?: string; onBehalfOf?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown[]> {
    return this.request<unknown[]>(
      "GET",
      `${PROFILES}/{profileId}/purchase-info/unmask`,
      { reason: query.reason, onBehalfOf: query.onBehalfOf },
      undefined,
      options,
      { profileId }
    );
  }

  /** `POST /prospects` — create a prospect. */
  async createProspect(body: JsonValue, options: RequestOptions = {}): Promise<Prospect> {
    return this.request<Prospect>("POST", PROSPECTS, {}, body, options);
  }

  /** `GET /prospects/{prospectId}` — masked prospect. */
  async getProspect(prospectId: string, options: RequestOptions = {}): Promise<Prospect[]> {
    return this.request<Prospect[]>(
      "GET",
      `${PROSPECTS}/{prospectId}`,
      {},
      undefined,
      options,
      { prospectId }
    );
  }

  /** `PATCH /prospects/{prospectId}` — update a prospect. */
  async updateProspect(
    prospectId: string,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<Prospect> {
    return this.request<Prospect>(
      "PATCH",
      `${PROSPECTS}/{prospectId}`,
      {},
      body,
      options,
      { prospectId }
    );
  }

  /** `DELETE /prospects/{prospectId}` — delete a prospect. */
  async deleteProspect(prospectId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${PROSPECTS}/{prospectId}`,
      {},
      undefined,
      options,
      { prospectId }
    );
  }

  /** `GET /prospects/{prospectId}/unmask` — unmasked prospect. */
  async getUnmaskedProspect(
    prospectId: string,
    query: { reason?: string } = {},
    options: RequestOptions = {}
  ): Promise<Prospect[]> {
    return this.request<Prospect[]>(
      "GET",
      `${PROSPECTS}/{prospectId}/unmask`,
      { reason: query.reason },
      undefined,
      options,
      { prospectId }
    );
  }

  private async request<T>(
    method: string,
    template: string,
    query: Record<string, QueryValue>,
    body: JsonValue,
    options: RequestOptions,
    pathParams: PathParams = {}
  ): Promise<T> {
    const path = fillPath(template, pathParams);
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
        if (this.appKey !== undefined) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken !== undefined) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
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
