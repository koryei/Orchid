/**
 * Zero-dependency TypeScript SDK for the Linux Foundation Reimbursements API
 * (`apisguru-apis-linuxfoundation.org-reimbursement-1.0-swagger`).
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
  { method: "GET", path: "/api-docs", operationId: "getDoc" },
  { method: "POST", path: "/expense/{action}/{reportId}", operationId: "expenseAction" },
  { method: "GET", path: "/health", operationId: "healthCheck" },
  { method: "PATCH", path: "/reimbursement/{projectId}", operationId: "updateReimbursement" },
  { method: "POST", path: "/reimbursement/{projectId}", operationId: "createReimbursement" },
  { method: "POST", path: "/reset", operationId: "resetPolicy" },
  { method: "POST", path: "/tag", operationId: "tagPolicy" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Standard error payload returned by the API. */
export interface ErrorResponse {
  readonly Code?: number;
  readonly Message?: string;
}

/** One dependency health entry. */
export interface HealthStatus {
  readonly Duration?: string;
  readonly Error?: string;
  readonly Healthy?: boolean;
  readonly Name?: string;
  readonly TimeStamp?: string;
}

/** Service health payload. */
export interface Health {
  readonly BuildTimeStamp?: string;
  readonly Githash?: string;
  readonly Healths?: readonly HealthStatus[];
  readonly Status?: string;
  readonly TimeStamp?: string;
}

/** Contact information of a beneficiary or policy owner. */
export interface Contact {
  readonly EmailAddress?: string;
  readonly Name?: string;
}

/** Reimbursement creation information. */
export interface PolicyCreateInput {
  readonly ProjectName: string;
}

/** Reimbursement update information. */
export interface PolicyUpdateInput {
  readonly Beneficiaries?: readonly Contact[];
  readonly Categories: readonly string[];
  readonly EntityType?: string;
  readonly Owner: Contact;
  readonly ProjectURL: string;
}

/** Expensify policy reset information. */
export interface PolicyResetInput {
  readonly PolicyID: string;
  readonly TemplatePolicyID?: string;
}

/** Expensify policy tag information. */
export interface PolicyTagInput {
  readonly Email?: string;
  readonly TicketID?: string;
  readonly TxnType?: string;
  readonly Username?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server (`/v1`) of the Linux Foundation gateway. */
  baseUrl?: string;
  /** API key sent in the `X-API-Key` header. */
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

const DEFAULT_BASE_URL = "https://api-gw.dev.platform.linuxfoundation.org/reimbursement-service/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Linux Foundation Reimbursements API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.LF_API_KEY });
 * const health = await client.healthCheck();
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
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api-docs` — get the swagger documentation of the service. */
  async getDoc(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/api-docs", undefined, undefined, options);
  }

  /** `POST /expense/{action}/{reportId}` — approve or reject an expense report. */
  async expenseAction(action: string, reportId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `/expense/${sanitizePathParam(action)}/${sanitizePathParam(reportId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /health` — service health status. */
  async healthCheck(options: RequestOptions = {}): Promise<Health> {
    return this.request<Health>("GET", "/health", undefined, undefined, options);
  }

  /** `PATCH /reimbursement/{projectId}` — update an existing reimbursement policy. */
  async updateReimbursement(
    projectId: string,
    body: PolicyUpdateInput,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "PATCH",
      `/reimbursement/${sanitizePathParam(projectId)}`,
      undefined,
      body,
      options
    );
  }

  /** `POST /reimbursement/{projectId}` — create a new reimbursement policy. */
  async createReimbursement(
    projectId: string,
    body: PolicyCreateInput & PolicyUpdateInput,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `/reimbursement/${sanitizePathParam(projectId)}`,
      undefined,
      body,
      options
    );
  }

  /** `POST /reset` — reset an existing policy to match the template policy. */
  async resetPolicy(body: PolicyResetInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("POST", "/reset", undefined, body, options);
  }

  /** `POST /tag` — add a tag to the policy. */
  async tagPolicy(body: PolicyTagInput, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("POST", "/tag", undefined, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams);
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
        if (this.apiKey) {
          headers.set("X-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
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
        const parsed = parseBody(text, response.status);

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
