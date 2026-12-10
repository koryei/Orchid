/**
 * Zero-dependency TypeScript SDK for the HubSpot CRM cards API
 * (`apisguru-apis-hubapi.com-crm-v3-openapi`).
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
  { method: "GET", path: "/sample-response", operationId: "get-/crm/v3/extensions/cards/sample-response" },
  { method: "GET", path: "/{appId}", operationId: "get-/crm/v3/extensions/cards/{appId}" },
  { method: "POST", path: "/{appId}", operationId: "post-/crm/v3/extensions/cards/{appId}" },
  { method: "DELETE", path: "/{appId}/{cardId}", operationId: "delete-/crm/v3/extensions/cards/{appId}/{cardId}" },
  { method: "GET", path: "/{appId}/{cardId}", operationId: "get-/crm/v3/extensions/cards/{appId}/{cardId}" },
  { method: "PATCH", path: "/{appId}/{cardId}", operationId: "patch-/crm/v3/extensions/cards/{appId}/{cardId}" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** A URL prefix accepted for card action URLs. */
export interface CardActions {
  readonly baseUrls: readonly string[];
}

/** Definition for a card display property. */
export interface CardDisplayProperty {
  readonly dataType: "BOOLEAN" | "CURRENCY" | "DATE" | "DATETIME" | "EMAIL" | "LINK" | "NUMERIC" | "STRING" | "STATUS";
  readonly label: string;
  readonly name: string;
  readonly options?: readonly DisplayOption[];
}

/** Option definition for STATUS data types. */
export interface DisplayOption {
  readonly label: string;
  readonly name: string;
  readonly type: "DEFAULT" | "SUCCESS" | "WARNING" | "DANGER" | "INFO";
}

/** Configuration for displayed info on a card. */
export interface CardDisplayBody {
  readonly properties: readonly CardDisplayProperty[];
}

/** A CRM object type where a card is displayed. */
export interface CardObjectTypeBody {
  readonly name: "contacts" | "deals" | "companies" | "tickets";
  readonly propertiesToSend: readonly string[];
}

/** Configuration for a card's data fetch request. */
export interface CardFetchBody {
  readonly objectTypes: readonly CardObjectTypeBody[];
  readonly targetUrl: string;
}

/** Patch variant of {@link CardFetchBody} with optional fields. */
export interface CardFetchBodyPatch {
  readonly objectTypes: readonly CardObjectTypeBody[];
  readonly targetUrl?: string;
}

/** State of a card definition to be created. */
export interface CardCreateRequest {
  readonly actions: CardActions;
  readonly display: CardDisplayBody;
  readonly fetch: CardFetchBody;
  readonly title: string;
}

/** Body for a patch with optional fields. */
export interface CardPatchRequest {
  readonly actions?: CardActions;
  readonly display?: CardDisplayBody;
  readonly fetch?: CardFetchBodyPatch;
  readonly title?: string;
}

/** Current state of a card definition. */
export interface CardResponse {
  readonly actions: CardActions;
  readonly createdAt?: string;
  readonly display: CardDisplayBody;
  readonly fetch: CardFetchBody;
  readonly id: string;
  readonly title: string;
  readonly updatedAt?: string;
}

/** List of card definitions. */
export interface CardListResponse {
  readonly results: readonly CardResponse[];
}

/** A section of a card detail payload. */
export interface IntegratorObjectResult {
  readonly actions: readonly unknown[];
  readonly id: string;
  readonly linkUrl?: string;
  readonly title: string;
  readonly tokens: readonly ObjectToken[];
}

/** A single token rendered in a card section. */
export interface ObjectToken {
  readonly dataType?: string;
  readonly label?: string;
  readonly name?: string;
  readonly value: string;
}

/** Card detail payload returned by `GET /sample-response`. */
export interface IntegratorCardPayloadResponse {
  readonly allItemsLinkUrl?: string;
  readonly cardLabel?: string;
  readonly responseVersion?: "v1" | "v3";
  readonly sections?: readonly IntegratorObjectResult[];
  readonly topLevelActions?: unknown;
  readonly totalCount: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional HubSpot API key sent as the `hapikey` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.hubapi.com/crm/v3/extensions/cards";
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

/** Substitute `{name}` placeholders in an OpenAPI path template. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the HubSpot CRM cards API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.HUBSPOT_KEY });
 * const cards = await client.listCards(1234);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    if (path.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /sample-response` — example card detail response payload. */
  async getSampleResponse(options: RequestOptions = {}): Promise<IntegratorCardPayloadResponse> {
    return this.request<IntegratorCardPayloadResponse>("GET", "/sample-response", {}, undefined, options);
  }

  /** `GET /{appId}` — all cards defined for an app. */
  async listCards(appId: number, options: RequestOptions = {}): Promise<CardListResponse> {
    return this.request<CardListResponse>("GET", "/{appId}", { appId }, undefined, options);
  }

  /** `POST /{appId}` — define a new card for an app. */
  async createCard(
    appId: number,
    body: CardCreateRequest,
    options: RequestOptions = {}
  ): Promise<CardResponse> {
    return this.request<CardResponse>("POST", "/{appId}", { appId }, body, options);
  }

  /** `GET /{appId}/{cardId}` — definition of a single card. */
  async getCard(appId: number, cardId: string, options: RequestOptions = {}): Promise<CardResponse> {
    return this.request<CardResponse>("GET", "/{appId}/{cardId}", { appId, cardId }, undefined, options);
  }

  /** `PATCH /{appId}/{cardId}` — update a card definition. */
  async updateCard(
    appId: number,
    cardId: string,
    body: CardPatchRequest,
    options: RequestOptions = {}
  ): Promise<CardResponse> {
    return this.request<CardResponse>("PATCH", "/{appId}/{cardId}", { appId, cardId }, body, options);
  }

  /** `DELETE /{appId}/{cardId}` — permanently delete a card definition. */
  async deleteCard(appId: number, cardId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", "/{appId}/{cardId}", { appId, cardId }, undefined, options);
  }

  private async request<T>(
    method: string,
    template: string,
    params: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, params), {
      hapikey: this.apiKey,
    });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
