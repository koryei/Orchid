/**
 * Zero-dependency TypeScript SDK for the Zapier Natural Language Actions (NLA) API
 * (`apisguru-apis-zapier.com-nla-1.0.0-openapi`).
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
  { method: "GET", path: "/api/v1/check/", operationId: "check" },
  { method: "GET", path: "/api/v1/configuration-link/", operationId: "get_configuration_link" },
  {
    method: "GET",
    path: "/api/v1/execution-log/{execution_log_id}/",
    operationId: "get_execution_log_endpoint",
  },
  { method: "GET", path: "/api/v1/exposed/", operationId: "list_exposed_actions" },
  {
    method: "POST",
    path: "/api/v1/exposed/{exposed_app_action_id}/execute/",
    operationId: "execute_app_action_endpoint",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Body of the `ErrorResponse` schema, returned with 400 responses. */
export interface ErrorResponse {
  readonly error: string;
}

/** Request body of `POST /api/v1/exposed/{exposed_app_action_id}/execute/`. */
export interface ExecuteRequest {
  /** Plain english instructions. Provide as much detail as possible. */
  readonly instructions: string;
  /** If true the action is not executed, only the resolved params are returned. */
  readonly preview_only?: boolean;
}

/** Status of an execution, matching the `ExecuteResponse.status` enum. */
export type ExecuteStatus = "success" | "error" | "empty" | "preview";

/** Response of the execute and execution-log endpoints (`ExecuteResponse`). */
export interface ExecuteResponse {
  readonly id: string;
  readonly action_used: string;
  readonly input_params: JsonObject;
  readonly review_url: string;
  readonly additional_results: readonly JsonObject[];
  readonly status?: ExecuteStatus;
  readonly result?: JsonObject;
  readonly result_field_labels?: JsonObject;
  readonly assistant_hint?: string;
  readonly error?: string;
}

/** One exposed action (`ExposedActionSchema`). */
export interface ExposedAction {
  readonly id: string;
  readonly operation_id: string;
  readonly description: string;
  /** Available hint fields for the action. */
  readonly params: JsonObject;
}

/** Response of `GET /api/v1/exposed/` (`ExposedActionResponseSchema`). */
export interface ExposedActionResponse {
  readonly results: readonly ExposedAction[];
  readonly configuration_link: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `X-API-Key` header. */
  apiKey?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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

const DEFAULT_BASE_URL = "https://nla.zapier.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ID_PATTERN = /^[A-Z0-9]{26}$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: string, name: string): string {
  if (!ID_PATTERN.test(value)) {
    throw new Error(`Invalid ${name}: expected 26 uppercase alphanumeric characters`);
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
 * Typed client for the Zapier NLA API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.NLA_API_KEY });
 * const exposed = await client.listExposedActions();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("://")) {
      throw new Error(`Invalid endpoint path (must be absolute and same-origin): ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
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

  /** `GET /api/v1/check/` - test that the API and auth are working. */
  async check(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/api/v1/check/", {}, options);
  }

  /** `GET /api/v1/configuration-link/` - link to configure more actions. */
  async getConfigurationLink(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/api/v1/configuration-link/", {}, options);
  }

  /** `GET /api/v1/execution-log/{execution_log_id}/` - fetch one execution log. */
  async getExecutionLog(executionLogId: string, options: RequestOptions = {}): Promise<ExecuteResponse> {
    const path = `/api/v1/execution-log/${pathSegment(executionLogId, "execution_log_id")}/`;
    return this.request<ExecuteResponse>("GET", path, {}, options);
  }

  /** `GET /api/v1/exposed/` - list the currently exposed actions. */
  async listExposedActions(options: RequestOptions = {}): Promise<ExposedActionResponse> {
    return this.request<ExposedActionResponse>("GET", "/api/v1/exposed/", {}, options);
  }

  /** `POST /api/v1/exposed/{exposed_app_action_id}/execute/` - run one action. */
  async executeAppAction(
    exposedAppActionId: string,
    body: ExecuteRequest,
    options: RequestOptions = {}
  ): Promise<ExecuteResponse> {
    const path = `/api/v1/exposed/${pathSegment(exposedAppActionId, "exposed_app_action_id")}/execute/`;
    return this.request<ExecuteResponse>("POST", path, { body }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    init: { query?: Record<string, QueryValue>; body?: unknown },
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer: ReturnType<typeof setTimeout> = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("X-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.bearerToken}`));
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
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
