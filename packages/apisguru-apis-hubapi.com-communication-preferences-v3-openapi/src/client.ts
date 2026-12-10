/**
 * Zero-dependency TypeScript SDK for the HubSpot Subscriptions / communication
 * preferences API (`apisguru-apis-hubapi.com-communication-preferences-v3-openapi`).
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
  { method: "GET", path: "/communication-preferences/v3/definitions", operationId: "getPage" },
  { method: "GET", path: "/communication-preferences/v3/status/email/{emailAddress}", operationId: "getEmailStatus" },
  { method: "POST", path: "/communication-preferences/v3/subscribe", operationId: "subscribe" },
  { method: "POST", path: "/communication-preferences/v3/unsubscribe", operationId: "unsubscribe" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Legal basis recorded when a contact's subscription status changes. */
export type LegalBasis =
  | "LEGITIMATE_INTEREST_PQL"
  | "LEGITIMATE_INTEREST_CLIENT"
  | "PERFORMANCE_OF_CONTRACT"
  | "CONSENT_WITH_NOTICE"
  | "NON_GDPR"
  | "PROCESS_AND_STORE"
  | "LEGITIMATE_INTEREST_OTHER";

/** Where the current status of a subscription was determined. */
export type SourceOfStatus = "PORTAL_WIDE_STATUS" | "BRAND_WIDE_STATUS" | "SUBSCRIPTION_STATUS";

/** Whether a contact is opted in or out of a subscription. */
export type SubscriptionStatusValue = "SUBSCRIBED" | "NOT_SUBSCRIBED";

/** A single subscription definition for the portal. */
export interface SubscriptionDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly isActive: boolean;
  readonly isDefault: boolean;
  readonly isInternal: boolean;
  readonly communicationMethod?: string;
  readonly purpose?: string;
}

/** Response of `GET /communication-preferences/v3/definitions`. */
export interface SubscriptionDefinitionsResponse {
  readonly subscriptionDefinitions: readonly SubscriptionDefinition[];
}

/** The status of a subscription for a contact. */
export interface PublicSubscriptionStatus {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly status: SubscriptionStatusValue;
  readonly sourceOfStatus: SourceOfStatus;
  readonly legalBasis?: LegalBasis;
  readonly legalBasisExplanation?: string;
  readonly preferenceGroupName?: string;
  readonly brandId?: number;
}

/** Response of `GET /communication-preferences/v3/status/email/{emailAddress}`. */
export interface PublicSubscriptionStatusesResponse {
  readonly recipient: string;
  readonly subscriptionStatuses: readonly PublicSubscriptionStatus[];
}

/** Request body for subscribe/unsubscribe. */
export interface PublicUpdateSubscriptionStatusRequest {
  readonly emailAddress: string;
  readonly subscriptionId: string;
  readonly legalBasis?: LegalBasis;
  readonly legalBasisExplanation?: string;
}

/** HubSpot error envelope. */
export interface HubSpotErrorDetail {
  readonly message: string;
  readonly code?: string;
  readonly context?: Record<string, readonly string[]>;
  readonly in?: string;
  readonly subCategory?: string;
}

/** HubSpot error envelope. */
export interface HubSpotError {
  readonly category: string;
  readonly correlationId: string;
  readonly message: string;
  readonly subCategory?: string;
  readonly context?: Record<string, readonly string[]>;
  readonly errors?: readonly HubSpotErrorDetail[];
  readonly links?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Private app token sent as the `private-app-legacy` header. */
  privateAppToken?: string;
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

const DEFAULT_BASE_URL = "https://api.hubapi.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  const decoded = value.replace(/%2e/gi, ".");
  if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the HubSpot communication preferences API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.HUBSPOT_TOKEN });
 * const { subscriptionDefinitions } = await client.getDefinitions();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly privateAppToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.privateAppToken = options.privateAppToken;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /communication-preferences/v3/definitions` — all subscription definitions for the portal. */
  async getDefinitions(options: RequestOptions = {}): Promise<SubscriptionDefinitionsResponse> {
    return this.request<SubscriptionDefinitionsResponse>("GET", "/communication-preferences/v3/definitions", {}, undefined, options);
  }

  /** `GET /communication-preferences/v3/status/email/{emailAddress}` — subscriptions and status for a contact. */
  async getEmailStatus(emailAddress: string, options: RequestOptions = {}): Promise<PublicSubscriptionStatusesResponse> {
    const path = `/communication-preferences/v3/status/email/${sanitizePathParam(emailAddress)}`;
    return this.request<PublicSubscriptionStatusesResponse>("GET", path, {}, undefined, options);
  }

  /** `POST /communication-preferences/v3/subscribe` — subscribe a contact to a subscription type. */
  async subscribe(
    body: PublicUpdateSubscriptionStatusRequest,
    options: RequestOptions = {}
  ): Promise<PublicSubscriptionStatus> {
    return this.request<PublicSubscriptionStatus>("POST", "/communication-preferences/v3/subscribe", {}, body, options);
  }

  /** `POST /communication-preferences/v3/unsubscribe` — unsubscribe a contact from a subscription type. */
  async unsubscribe(
    body: PublicUpdateSubscriptionStatusRequest,
    options: RequestOptions = {}
  ): Promise<PublicSubscriptionStatus> {
    return this.request<PublicSubscriptionStatus>("POST", "/communication-preferences/v3/unsubscribe", {}, body, options);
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (this.privateAppToken) {
          headers.set("private-app-legacy", sanitizeHeaderValue(this.privateAppToken));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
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
