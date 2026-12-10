/**
 * Zero-dependency TypeScript SDK for the Azure Software Plan API
 * (`apisguru-apis-azure.com-softwareplan-2019-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Software Plan OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register",
    operationId: "SoftwarePlan_Register",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits",
    operationId: "HybridUseBenefit_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
    operationId: "HybridUseBenefit_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
    operationId: "HybridUseBenefit_Get",
  },
  {
    method: "PATCH",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
    operationId: "HybridUseBenefit_Update",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}",
    operationId: "HybridUseBenefit_Create",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions",
    operationId: "HybridUseBenefitRevision_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.SoftwarePlan/operations",
    operationId: "Operations_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Defined error codes returned to the client. */
export type ErrorCode = "InvalidRequestParameter" | "MissingRequestParameter";

/** Error object returned by the resource provider. */
export interface SoftwarePlanError {
  readonly code?: ErrorCode;
  readonly message?: string;
}

/** Current provisioning state of a hybrid use benefit. */
export type ProvisioningState = "Succeeded" | "Cancelled" | "Failed";

/** The SKU applied to a hybrid use benefit. */
export interface Sku {
  readonly name?: string;
}

/** Hybrid use benefit properties. */
export interface HybridUseBenefitProperties {
  readonly createdDate?: string;
  readonly lastUpdatedDate?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Response on GET of a hybrid use benefit. */
export interface HybridUseBenefitModel {
  readonly etag?: number;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: HybridUseBenefitProperties;
  readonly sku: Sku;
  readonly type?: string;
}

/** List of hybrid use benefits. */
export interface HybridUseBenefitListResult {
  readonly nextLink?: string;
  readonly value?: readonly HybridUseBenefitModel[];
}

/** Display fields for an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Operation response. */
export interface OperationResponse {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** List of all operations. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly OperationResponse[];
}

/** Parameters accepted by {@link SoftwarePlanClient.listHybridUseBenefits}. */
export interface ListHybridUseBenefitsParams {
  readonly filter?: string;
}

/** Constructor options for {@link SoftwarePlanClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-06-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["scope"]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeResourcePath(key: string, value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return `/${segments.join("/")}`;
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(key, value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Software Plan management API.
 *
 * @example
 * const client = new SoftwarePlanClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations(scope);
 */
export class SoftwarePlanClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register`. */
  async register(subscriptionId: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.SoftwarePlan/register", {
      subscriptionId,
    });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits`. */
  async listHybridUseBenefits(
    scope: string,
    params: ListHybridUseBenefitsParams = {},
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitListResult> {
    const path = fillPath("/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits", { scope });
    return this.send<HybridUseBenefitListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`. */
  async getHybridUseBenefit(
    scope: string,
    planId: string,
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitModel> {
    const path = fillPath("/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}", {
      scope,
      planId,
    });
    return this.send<HybridUseBenefitModel>("GET", path, { signal: options.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`. */
  async createHybridUseBenefit(
    scope: string,
    planId: string,
    body: HybridUseBenefitModel,
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitModel> {
    const path = fillPath("/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}", {
      scope,
      planId,
    });
    return this.send<HybridUseBenefitModel>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`. */
  async updateHybridUseBenefit(
    scope: string,
    planId: string,
    body: HybridUseBenefitModel,
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitModel> {
    const path = fillPath("/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}", {
      scope,
      planId,
    });
    return this.send<HybridUseBenefitModel>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}`. */
  async deleteHybridUseBenefit(scope: string, planId: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}", {
      scope,
      planId,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions`. */
  async listHybridUseBenefitRevisions(
    scope: string,
    planId: string,
    options: RequestOptions = {}
  ): Promise<HybridUseBenefitListResult> {
    const path = fillPath("/{scope}/providers/Microsoft.SoftwarePlan/hybridUseBenefits/{planId}/revisions", {
      scope,
      planId,
    });
    return this.send<HybridUseBenefitListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.SoftwarePlan/operations`. */
  async listOperations(scope: string, options: RequestOptions = {}): Promise<OperationList> {
    const path = fillPath("/{scope}/providers/Microsoft.SoftwarePlan/operations", { scope });
    return this.send<OperationList>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new SoftwarePlanClient(options)`. */
export function createClient(options: ClientOptions = {}): SoftwarePlanClient {
  return new SoftwarePlanClient(options);
}
