/**
 * Zero-dependency TypeScript SDK for the Twilio Content API v1 (1.55.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `btoa`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-twilio.com-twilio_content_v1-1.55.0-openapi.json`.
 */
import type {
  ApprovalFetch,
  Content,
  ContentAndApprovalsPage,
  ContentPage,
  LegacyContentPage,
  ListParams,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ContentClient}. */
export interface ContentClientOptions {
  /** API root, defaults to `https://content.twilio.com`. */
  baseUrl?: string;
  /** Twilio Account SID used as the HTTP Basic username. */
  accountSid?: string;
  /** Twilio Auth Token used as the HTTP Basic password. */
  authToken?: string;
  /** Pre-encoded `Authorization` header value, overrides accountSid/authToken. */
  authorization?: string;
  /** Async credentials supplier, invoked before every request. */
  getCredentials?: () => Promise<{ accountSid: string; authToken: string } | undefined> | { accountSid: string; authToken: string } | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ContentApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ContentApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://content.twilio.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function basicAuth(accountSid: string, authToken: string): string {
  return `Basic ${btoa(`${accountSid}:${authToken}`)}`;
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

function isRetryable(err: unknown): boolean {
  if (err instanceof ContentApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Twilio Content API v1. */
export class ContentClient {
  readonly baseUrl: string;
  private readonly accountSid?: string;
  private readonly authToken?: string;
  private readonly authorization?: string;
  private readonly getCredentials?: () => Promise<{ accountSid: string; authToken: string } | undefined> | { accountSid: string; authToken: string } | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ContentClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.authorization = options.authorization;
    this.getCredentials = options.getCredentials;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ContentApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async resolveAuthorization(): Promise<string | undefined> {
    if (this.authorization) {
      return this.authorization;
    }
    if (this.accountSid !== undefined && this.authToken !== undefined) {
      return basicAuth(this.accountSid, this.authToken);
    }
    if (this.getCredentials) {
      const creds = await this.getCredentials();
      if (creds) {
        return basicAuth(creds.accountSid, creds.authToken);
      }
    }
    return undefined;
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const authorization = await this.resolveAuthorization();
    if (authorization) {
      headers.set("Authorization", rejectHeaderInjection(authorization));
    }
    headers.set("Accept", "application/json");
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ContentApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- Content ------------------------------------------------------------

  /** `GET /v1/Content` - Retrieve a list of Contents belonging to the account. */
  listContent(params: ListParams = {}): Promise<ContentPage> {
    return this.request<ContentPage>("GET", "/v1/Content", { query: { ...params } });
  }

  /** `DELETE /v1/Content/{Sid}` - Deletes a Content resource. */
  async deleteContent(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Content/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v1/Content/{Sid}` - Fetch a Content resource by its unique Sid. */
  fetchContent(sid: string): Promise<Content> {
    return this.request<Content>("GET", "/v1/Content/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `GET /v1/Content/{Sid}/ApprovalRequests` - Fetch a Content resource's approval status. */
  fetchApprovalFetch(sid: string): Promise<ApprovalFetch> {
    return this.request<ApprovalFetch>("GET", "/v1/Content/{Sid}/ApprovalRequests", { pathParams: { Sid: sid } });
  }

  // ---- ContentAndApprovals ------------------------------------------------

  /** `GET /v1/ContentAndApprovals` - Retrieve a list of Contents with approval statuses. */
  listContentAndApprovals(params: ListParams = {}): Promise<ContentAndApprovalsPage> {
    return this.request<ContentAndApprovalsPage>("GET", "/v1/ContentAndApprovals", { query: { ...params } });
  }

  // ---- LegacyContent ------------------------------------------------------

  /** `GET /v1/LegacyContent` - Retrieve a list of Legacy Contents belonging to the account. */
  listLegacyContent(params: ListParams = {}): Promise<LegacyContentPage> {
    return this.request<LegacyContentPage>("GET", "/v1/LegacyContent", { query: { ...params } });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/Content", operationId: "ListContent" },
  { method: "DELETE", path: "/v1/Content/{Sid}", operationId: "DeleteContent" },
  { method: "GET", path: "/v1/Content/{Sid}", operationId: "FetchContent" },
  { method: "GET", path: "/v1/Content/{Sid}/ApprovalRequests", operationId: "FetchApprovalFetch" },
  { method: "GET", path: "/v1/ContentAndApprovals", operationId: "ListContentAndApprovals" },
  { method: "GET", path: "/v1/LegacyContent", operationId: "ListLegacyContent" },
];
