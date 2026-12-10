/**
 * Zero-dependency TypeScript SDK for the Azure API Management Quotas REST API
 * (API version 2017-03-01, data-plane preview).
 *
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Quota counter value details. */
export interface QuotaCounterValueContractProperties {
  /** Number of times Counter was called. */
  callsCount?: number;
  /** Data Transferred in KiloBytes. */
  kbTransferred?: number;
}

/** Quota counter details. */
export interface QuotaCounterContract {
  /** The Key value of the Counter. Must not be empty. */
  counterKey: string;
  /** Identifier of the Period for which the counter was collected. Must not be empty. */
  periodKey: string;
  /** The date of the start of Counter Period (ISO 8601). */
  periodStartTime: string;
  /** The date of the end of Counter Period (ISO 8601). */
  periodEndTime: string;
  /** Quota counter value details. */
  Value?: QuotaCounterValueContractProperties;
}

/** Paged Quota Counter list representation. */
export interface QuotaCounterCollection {
  /** Quota counter values. */
  value?: QuotaCounterContract[];
  /** Total record count number across all pages. */
  count?: number;
  /** Next page link if any. */
  nextLink?: string;
}

/** Quota counter value details wrapper. */
export interface QuotaCounterValueContract {
  /** Quota counter value details. */
  value?: QuotaCounterValueContractProperties;
}

export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}

export interface ErrorBodyContract {
  code?: string;
  message?: string;
  details?: ErrorFieldContract[];
}

export interface RetryOptions {
  /** Retries attempted after the first request. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Per-request abort timeout in milliseconds. */
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  /** Management endpoint of the API Management service instance. */
  baseUrl?: string;
  /** Injected fetch implementation (defaults to the global fetch). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers sent with every request (for example Authorization). */
  headers?: Record<string, string>;
  /** Azure API version query value. */
  apiVersion?: string;
}

export interface QuotaCounterScope {
  quotaCounterKey: string;
}

export interface QuotaPeriodScope extends QuotaCounterScope {
  quotaPeriodKey: string;
}

export interface UpdateQuotaByCounterKeysParams extends QuotaCounterScope {
  body: QuotaCounterValueContractProperties;
}

export interface UpdateQuotaByPeriodKeysParams extends QuotaPeriodScope {
  body: QuotaCounterValueContractProperties;
}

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

const QUOTA_COUNTER_PATH = "/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTA_COUNTER_PATH}/{quotaPeriodKey}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: QUOTA_COUNTER_PATH, operationId: "QuotaByCounterKeys_List" },
  { method: "PATCH", path: QUOTA_COUNTER_PATH, operationId: "QuotaByCounterKeys_Update" },
  { method: "GET", path: QUOTA_PERIOD_PATH, operationId: "QuotaByPeriodKeys_Get" },
  { method: "PATCH", path: QUOTA_PERIOD_PATH, operationId: "QuotaByPeriodKeys_Update" },
];

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2017-03-01";

/**
 * Validates a path parameter and percent-encodes it segment by segment.
 * Rejects traversal, CRLF, NUL bytes and encoded dots.
 */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Substitutes `{name}` template placeholders with sanitized path parameters. */
export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function requireHeaderSafe(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${name} header value`);
  }
  return value;
}

function counterParams(scope: QuotaCounterScope): Record<string, string> {
  return { quotaCounterKey: requireValue("quotaCounterKey", scope.quotaCounterKey) };
}

function periodParams(scope: QuotaPeriodScope): Record<string, string> {
  return {
    ...counterParams(scope),
    quotaPeriodKey: requireValue("quotaPeriodKey", scope.quotaPeriodKey),
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type QueryParams = Record<string, string | number | undefined>;

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

export class ApiManagementQuotasClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: QueryParams): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private buildHeaders(extra: Record<string, string>, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...extra })) {
      headers.set(key, requireHeaderSafe(key, value));
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async parseBody(response: Response): Promise<unknown> {
    const text = await response.text();
    if (text.length === 0) return undefined;
    try {
      return JSON.parse(text);
    } catch {
      if (response.ok) {
        throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
      }
      return text;
    }
  }

  private async send<T>(
    method: string,
    path: string,
    query: QueryParams,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt++) {
      const headers = this.buildHeaders(extraHeaders ?? {}, payload !== undefined);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = await this.parseBody(response);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Lists current quota counter periods associated with the counter-key configured in the policy. */
  async listByCounterKey(params: QuotaCounterScope): Promise<QuotaCounterCollection | undefined> {
    return this.send<QuotaCounterCollection | undefined>(
      "GET",
      buildPath(QUOTA_COUNTER_PATH, counterParams(params)),
      {}
    );
  }

  /** Updates every quota counter value for the existing counter key (used to reset counters). */
  async updateByCounterKey(params: UpdateQuotaByCounterKeysParams): Promise<void> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.send<undefined>(
      "PATCH",
      buildPath(QUOTA_COUNTER_PATH, counterParams(params)),
      {},
      params.body
    );
  }

  /** Gets the quota counter value for a specific period in the service instance. */
  async getByPeriodKey(params: QuotaPeriodScope): Promise<QuotaCounterContract | undefined> {
    return this.send<QuotaCounterContract | undefined>(
      "GET",
      buildPath(QUOTA_PERIOD_PATH, periodParams(params)),
      {}
    );
  }

  /** Updates an existing quota counter value for the specified period. */
  async updateByPeriodKey(params: UpdateQuotaByPeriodKeysParams): Promise<void> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    await this.send<undefined>(
      "PATCH",
      buildPath(QUOTA_PERIOD_PATH, periodParams(params)),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementQuotasClient {
  return new ApiManagementQuotasClient(options);
}
