/**
 * Zero-dependency TypeScript SDK for the ZEIT API (v2019-01-07).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-zeit.co-v2019-01-07-openapi.json`.
 */
import type {
  DomainErrorResponse,
  DomainResponse,
  DomainsListResponse,
  Webhook,
  WebhookCreateRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ZeitClient}. */
export interface ZeitClientOptions {
  /** API root, defaults to `https://api.zeit.co`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link ZeitClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
export class ZeitApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ZeitApiError";
    this.status = status;
    this.body = body;
  }

  /** The structured `{ error: { code, message, name } }` payload, when present. */
  get detail(): DomainErrorResponse["error"] | undefined {
    const body = this.body;
    if (body && typeof body === "object" && "error" in body) {
      return (body as DomainErrorResponse).error;
    }
    return undefined;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.zeit.co";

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
 * Interpolates both OpenAPI styles (`{name}` and `:name`) into a path template.
 */
function interpolate(pathTemplate: string, pathParams?: Record<string, string | number | boolean>): string {
  const read = (name: string): string => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  };
  return pathTemplate
    .split("/")
    .map((segment) => {
      const brace = /^\{([^}]+)\}$/.exec(segment);
      if (brace?.[1]) {
        return read(brace[1]);
      }
      const colon = /^:([A-Za-z0-9_]+)$/.exec(segment);
      if (colon?.[1]) {
        return read(colon[1]);
      }
      return segment;
    })
    .join("/");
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
  const resolved = interpolate(pathTemplate, pathParams);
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
  if (err instanceof ZeitApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the ZEIT API (v2019-01-07). */
export class ZeitClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ZeitClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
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
          err instanceof ZeitApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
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
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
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
      const error = new ZeitApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- webhooks -----------------------------------------------------------

  /** `GET /v1/integrations/webhooks` - Get a list of existent webhooks. */
  getWebhooks(query: { teamId?: string } = {}): Promise<Webhook[]> {
    return this.request<Webhook[]>("GET", "/v1/integrations/webhooks", { query });
  }

  /** `POST /v1/integrations/webhooks` - Create a new webhook. */
  createWebhook(body: WebhookCreateRequest, query: { teamId?: string } = {}): Promise<Webhook> {
    return this.request<Webhook>("POST", "/v1/integrations/webhooks", { body, query });
  }

  /** `DELETE /v1/integrations/webhooks/:id` - Remove a webhook by id. */
  async deleteWebhooks(id: string, query: { teamId?: string } = {}): Promise<void> {
    await this.request<void>("DELETE", "/v1/integrations/webhooks/:id", { pathParams: { id }, query });
  }

  // ---- domains ------------------------------------------------------------

  /** `GET /v4/domains` - Gets a list of domains registered for the authenticating user. */
  getDomains(query: { teamId?: string } = {}): Promise<DomainsListResponse> {
    return this.request<DomainsListResponse>("GET", "/v4/domains", { query });
  }

  /** `GET /v4/domains/{name}` - Get a domain for the authenticated user by name. */
  getDomain(name: string, query: { teamId?: string } = {}): Promise<DomainResponse> {
    return this.request<DomainResponse>("GET", "/v4/domains/{name}", { pathParams: { name }, query });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/integrations/webhooks", operationId: "getWebhooks" },
  { method: "POST", path: "/v1/integrations/webhooks", operationId: "createWebhook" },
  { method: "DELETE", path: "/v1/integrations/webhooks/:id", operationId: "deleteWebhooks" },
  { method: "GET", path: "/v4/domains", operationId: "getDomains" },
  { method: "GET", path: "/v4/domains/{name}", operationId: "getDomain" },
];
