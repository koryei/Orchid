/**
 * Zero-dependency TypeScript SDK for the 1Password Events API (v1.2.0).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  AuditEventItems,
  EventsRequest,
  Introspection,
  IntrospectionV2,
  ItemUsageItems,
  SignInAttemptItems,
} from "./types";

/** Default API origin (the 1Password US service). */
export const DEFAULT_BASE_URL = "https://events.1password.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link EventsClient}. */
export interface EventsClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** JWT-SA bearer token or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const EP_AUTH_INTROSPECT: EndpointSpec = {
  method: "GET",
  path: "/api/auth/introspect",
  operationId: "getAuthIntrospect",
};

const EP_AUDIT_EVENTS: EndpointSpec = {
  method: "POST",
  path: "/api/v1/auditevents",
  operationId: "getAuditEvents",
};

const EP_ITEM_USAGES: EndpointSpec = {
  method: "POST",
  path: "/api/v1/itemusages",
  operationId: "getItemUsages",
};

const EP_SIGN_IN_ATTEMPTS: EndpointSpec = {
  method: "POST",
  path: "/api/v1/signinattempts",
  operationId: "getSignInAttempts",
};

const EP_AUTH_INTROSPECT_V2: EndpointSpec = {
  method: "GET",
  path: "/api/v2/auth/introspect",
  operationId: "getAuthIntrospectV2",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_AUTH_INTROSPECT,
  EP_AUDIT_EVENTS,
  EP_ITEM_USAGES,
  EP_SIGN_IN_ATTEMPTS,
  EP_AUTH_INTROSPECT_V2,
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "Error" in body) {
    const error = (body as { Error?: { Message?: unknown } }).Error;
    if (error && typeof error.Message === "string" && error.Message.length > 0) {
      return error.Message;
    }
  }
  return undefined;
}

/** Client for the 1Password Events API. */
export class EventsClient {
  readonly baseUrl: string;
  private readonly config: EventsClientConfig;

  constructor(config: EventsClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(endpoint: EndpointSpec, pathParams?: Record<string, string | number | boolean>): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      body?: unknown;
      pathParams?: Record<string, string | number | boolean>;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpoint, options.pathParams);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /**
   * Performs introspection of the provided Bearer JWT token.
   * @deprecated Use {@link getAuthIntrospectV2} instead.
   */
  getAuthIntrospect(options?: RequestOptions): Promise<Introspection> {
    return this.request<Introspection>(EP_AUTH_INTROSPECT, options);
  }

  /** Retrieves audit events for actions performed by team members within a 1Password account. */
  getAuditEvents(body: EventsRequest, options?: RequestOptions): Promise<AuditEventItems> {
    return this.request<AuditEventItems>(EP_AUDIT_EVENTS, { ...options, body });
  }

  /** Retrieves events for each usage of an item stored in a shared vault within a 1Password account. */
  getItemUsages(body: EventsRequest, options?: RequestOptions): Promise<ItemUsageItems> {
    return this.request<ItemUsageItems>(EP_ITEM_USAGES, { ...options, body });
  }

  /** Retrieves events for both successful and failed attempts to sign into a 1Password account. */
  getSignInAttempts(body: EventsRequest, options?: RequestOptions): Promise<SignInAttemptItems> {
    return this.request<SignInAttemptItems>(EP_SIGN_IN_ATTEMPTS, { ...options, body });
  }

  /** Performs introspection of the provided Bearer JWT token (v2 response shape). */
  getAuthIntrospectV2(options?: RequestOptions): Promise<IntrospectionV2> {
    return this.request<IntrospectionV2>(EP_AUTH_INTROSPECT_V2, options);
  }
}

/** Create an {@link EventsClient}. */
export function createClient(config: EventsClientConfig = {}): EventsClient {
  return new EventsClient(config);
}
