/**
 * Zero-dependency TypeScript SDK for the Apideck Lead API
 * (`apisguru-apis-apideck.com-lead-10.0.0-openapi`).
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
  { method: "GET", path: "/lead/leads", operationId: "leadsAll" },
  { method: "POST", path: "/lead/leads", operationId: "leadsAdd" },
  { method: "GET", path: "/lead/leads/{id}", operationId: "leadsOne" },
  { method: "PATCH", path: "/lead/leads/{id}", operationId: "leadsUpdate" },
  { method: "DELETE", path: "/lead/leads/{id}", operationId: "leadsDelete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Nested `deepObject` query value (e.g. `filter[first_name]=Elon`). */
export type QueryObject = Readonly<Record<string, unknown>>;

/** Query object: plain values plus `deepObject` style nested filters. */
export type QueryParams = Readonly<Record<string, QueryValue | QueryObject>>;

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** JSON object shape shared by the loosely typed OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Custom mappings bag returned for connector-specific fields. */
export type CustomMappings = Readonly<Record<string, unknown>>;

/** Currency code (ISO 4217) as accepted by the API. */
export type Currency = string;

/** Tag list attached to a lead. */
export type Tags = readonly string[];

/** A postal address attached to a lead. */
export interface Address extends JsonObject {
  readonly id?: string | null;
  readonly type?: string | null;
  readonly string?: string | null;
  readonly name?: string | null;
  readonly line1?: string | null;
  readonly line2?: string | null;
  readonly line3?: string | null;
  readonly line4?: string | null;
  readonly street_number?: string | null;
  readonly city?: string | null;
  readonly state?: string | null;
  readonly postal_code?: string | null;
  readonly country?: string | null;
  readonly latitude?: string | null;
  readonly longitude?: string | null;
  readonly county?: string | null;
  readonly contact_name?: string | null;
  readonly salutation?: string | null;
  readonly phone_number?: string | null;
  readonly fax?: string | null;
  readonly email?: string | null;
  readonly website?: string | null;
  readonly notes?: string | null;
  readonly row_version?: string | null;
}

/** An email address attached to a lead. */
export interface Email extends JsonObject {
  readonly id?: string | null;
  readonly email: string;
  readonly type?: string | null;
}

/** A phone number attached to a lead. */
export interface PhoneNumber extends JsonObject {
  readonly id?: string | null;
  readonly country_code?: string | null;
  readonly area_code?: string | null;
  readonly number: string;
  readonly extension?: string | null;
  readonly type?: string | null;
}

/** A social link attached to a lead. */
export interface SocialLink extends JsonObject {
  readonly id?: string | null;
  readonly url: string;
  readonly type?: string | null;
}

/** A website attached to a lead. */
export interface Website extends JsonObject {
  readonly id?: string | null;
  readonly url: string;
  readonly type?: string | null;
}

/** A custom field value, which may be a scalar, object or array. */
export type CustomFieldValue =
  | string
  | number
  | boolean
  | JsonObject
  | readonly string[]
  | readonly JsonObject[]
  | null;

/** A connector-defined custom field. */
export interface CustomField extends JsonObject {
  readonly id: string;
  readonly name?: string | null;
  readonly description?: string | null;
  readonly value?: CustomFieldValue;
}

/** The lead resource as accepted by create/update. */
export interface Lead extends JsonObject {
  readonly id?: string;
  readonly name: string;
  readonly company_name: string | null;
  readonly company_id?: string | null;
  readonly owner_id?: string | null;
  readonly lead_id?: string | null;
  readonly lead_source?: string | null;
  readonly first_name?: string | null;
  readonly last_name?: string | null;
  readonly description?: string | null;
  readonly prefix?: string | null;
  readonly title?: string | null;
  readonly language?: string | null;
  readonly status?: string | null;
  readonly monetary_amount?: number | null;
  readonly currency?: Currency | null;
  readonly fax?: string | null;
  readonly websites?: readonly Website[];
  readonly addresses?: readonly Address[];
  readonly social_links?: readonly SocialLink[];
  readonly phone_numbers?: readonly PhoneNumber[];
  readonly emails?: readonly Email[];
  readonly custom_fields?: readonly CustomField[];
  readonly tags?: Tags | null;
  readonly custom_mappings?: CustomMappings | null;
  readonly created_at?: string | null;
  readonly updated_at?: string | null;
}

/** Filter accepted by `GET /lead/leads` (`filter` deepObject). */
export interface LeadsFilter extends JsonObject {
  readonly name?: string;
  readonly first_name?: string;
  readonly last_name?: string;
  readonly email?: string;
}

/** Sort accepted by `GET /lead/leads` (`sort` deepObject). */
export interface LeadsSort extends JsonObject {
  readonly by?: "created_at" | "updated_at" | "name" | "first_name" | "last_name" | "email";
  readonly direction?: "asc" | "desc";
}

/** Standard Apideck response envelope. */
export interface ApideckResponse<T> extends JsonObject {
  readonly status_code?: number;
  readonly status?: string;
  readonly service?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly data?: T;
  readonly meta?: JsonObject;
  readonly links?: JsonObject;
}

/** Response envelope carrying a unified id. */
export interface UnifiedIdResponse extends ApideckResponse<JsonObject> {
  readonly data?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://unify.apideck.com`. */
  baseUrl?: string;
  /** Apideck application id sent as `x-apideck-app-id`. */
  appId?: string;
  /** Apideck API key sent as a bearer `Authorization` header. */
  apiKey?: string;
  /** Consumer id sent as `x-apideck-consumer-id`. */
  consumerId?: string;
  /** Downstream service id sent as `x-apideck-service-id`. */
  serviceId?: string;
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

/** Per-call options shared by every request. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Include the raw response from the downstream connector. */
  readonly raw?: boolean;
  /** Downstream service id for this call (overrides the client default). */
  readonly serviceId?: string;
}

/** Parameters for `GET /lead/leads`. */
export interface LeadsAllParams extends RequestOptions {
  readonly cursor?: string | null;
  readonly limit?: number;
  readonly filter?: LeadsFilter;
  readonly sort?: LeadsSort;
  readonly fields?: string | null;
}

/** Parameters for `POST /lead/leads`. */
export interface LeadsAddParams extends RequestOptions {
  readonly lead: Lead;
}

/** Parameters for `GET /lead/leads/{id}`. */
export interface LeadsOneParams extends RequestOptions {
  readonly id: string;
  readonly fields?: string | null;
}

/** Parameters for `PATCH /lead/leads/{id}`. */
export interface LeadsUpdateParams extends RequestOptions {
  readonly id: string;
  readonly lead: Lead;
}

/** Parameters for `DELETE /lead/leads/{id}`. */
export interface LeadsDeleteParams extends RequestOptions {
  readonly id: string;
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

const DEFAULT_BASE_URL = "https://unify.apideck.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly serviceId?: string;
}

interface RawResponse {
  readonly text: string;
  readonly contentType: string;
}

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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function isEmptyQueryValue(value: unknown): boolean {
  return value === undefined || value === null || value === "";
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (isEmptyQueryValue(value)) {
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const [subKey, subValue] of Object.entries(value)) {
        if (isEmptyQueryValue(subValue)) {
          continue;
        }
        url.searchParams.set(`${key}[${subKey}]`, String(subValue));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Apideck Lead API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.APIDECK_KEY, appId: "app" });
 * const leads = await client.leadsAll({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly consumerId: string | undefined;
  private readonly serviceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.apiKey = options.apiKey;
    this.consumerId = options.consumerId;
    this.serviceId = options.serviceId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `GET /lead/leads` — list leads. */
  async leadsAll(params: LeadsAllParams = {}): Promise<ApideckResponse<readonly Lead[]>> {
    return this.requestJson("GET", "/lead/leads", {
      query: {
        raw: params.raw,
        cursor: params.cursor,
        limit: params.limit,
        filter: params.filter,
        sort: params.sort,
        fields: params.fields,
      },
      signal: params.signal,
      serviceId: params.serviceId,
    });
  }

  /** `POST /lead/leads` — create a lead. */
  async leadsAdd(params: LeadsAddParams): Promise<UnifiedIdResponse> {
    return this.requestJson("POST", "/lead/leads", {
      query: { raw: params.raw },
      body: params.lead,
      signal: params.signal,
      serviceId: params.serviceId,
    });
  }

  /** `GET /lead/leads/{id}` — get one lead. */
  async leadsOne(params: LeadsOneParams): Promise<ApideckResponse<Lead>> {
    return this.requestJson("GET", "/lead/leads/{id}", {
      path: { id: params.id },
      query: { raw: params.raw, fields: params.fields },
      signal: params.signal,
      serviceId: params.serviceId,
    });
  }

  /** `PATCH /lead/leads/{id}` — update a lead. */
  async leadsUpdate(params: LeadsUpdateParams): Promise<UnifiedIdResponse> {
    return this.requestJson("PATCH", "/lead/leads/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      body: params.lead,
      signal: params.signal,
      serviceId: params.serviceId,
    });
  }

  /** `DELETE /lead/leads/{id}` — delete a lead. */
  async leadsDelete(params: LeadsDeleteParams): Promise<UnifiedIdResponse> {
    return this.requestJson("DELETE", "/lead/leads/{id}", {
      path: { id: params.id },
      query: { raw: params.raw },
      signal: params.signal,
      serviceId: params.serviceId,
    });
  }

  private buildHeaders(accept: string, serviceId: string | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.appId !== undefined) {
      headers.set("x-apideck-app-id", sanitizeHeaderValue(this.appId));
    }
    if (this.consumerId !== undefined) {
      headers.set("x-apideck-consumer-id", sanitizeHeaderValue(this.consumerId));
    }
    const service = serviceId ?? this.serviceId;
    if (service !== undefined) {
      headers.set("x-apideck-service-id", sanitizeHeaderValue(service));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    headers.set("Accept", accept);
    return headers;
  }

  private async requestJson<T>(method: string, path: string, params: CallParams): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const response = await this.send(
      method,
      url,
      "application/json",
      params.signal,
      params.body,
      params.serviceId
    );
    let parsed: unknown;
    try {
      parsed = response.text.length === 0 ? undefined : JSON.parse(response.text);
    } catch {
      throw new ApiError("Malformed JSON response", 200, response.text);
    }
    return parsed as T;
  }

  private async send(
    method: string,
    url: URL,
    accept: string,
    signal: AbortSignal | undefined,
    body: unknown,
    serviceId: string | undefined
  ): Promise<RawResponse> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(accept, serviceId);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return { text, contentType: response.headers.get("Content-Type") ?? "" };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text)
        );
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
