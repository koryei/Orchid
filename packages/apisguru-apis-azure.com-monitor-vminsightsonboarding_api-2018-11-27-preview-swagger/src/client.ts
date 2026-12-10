/**
 * Zero-dependency TypeScript SDK for the Azure VM Insights Onboarding API
 * (`apisguru-apis-azure.com-monitor-vminsightsonboarding_api-2018-11-27-preview-swagger`).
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
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default",
    operationId: "VMInsights_GetOnboardingStatus",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The data status reported for a resource. */
export type DataStatus = "present" | "notPresent";

/** The onboarding status reported for a resource. */
export type OnboardingStatus = "onboarded" | "notOnboarded" | "unknown";

/** Information about a Log Analytics workspace. */
export interface WorkspaceInfo {
  /** Azure Resource Manager identifier of the Log Analytics workspace. */
  id: string;
  /** Location of the Log Analytics workspace. */
  location: string;
  /** Resource properties. */
  properties: {
    /** Log Analytics workspace identifier. */
    customerId: string;
  };
}

/** Information about a container with data for a given resource. */
export interface DataContainer {
  workspace: WorkspaceInfo;
}

/** An azure resource object. */
export interface ProxyResource {
  /** Azure resource Id. */
  id?: string;
  /** Azure resource name. */
  name?: string;
  /** Azure resource type. */
  type?: string;
}

/** Properties of a VM Insights onboarding status. */
export interface VMInsightsOnboardingStatusProperties {
  /** Containers that currently store VM Insights data for the specified resource. */
  data?: DataContainer[];
  /** The status of VM Insights data from the resource. */
  dataStatus: DataStatus;
  /** The onboarding status for the resource. */
  onboardingStatus: OnboardingStatus;
  /** Azure Resource Manager identifier of the resource whose onboarding status is represented. */
  resourceId: string;
}

/** VM Insights onboarding status for a resource. */
export interface VMInsightsOnboardingStatus extends ProxyResource {
  properties?: VMInsightsOnboardingStatusProperties;
}

/** Error details. */
export interface ErrorDetail {
  /** Error code identifying the specific error. */
  code: string;
  /** Error message in the caller's locale. */
  message?: string;
}

/** An error response from the API. */
export interface ResponseWithError {
  error: ErrorDetail;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2018-11-27-preview`. */
  apiVersion?: string;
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

/** Options accepted by {@link OrchidClient.getOnboardingStatus}. */
export interface GetOnboardingStatusParams extends RequestOptions {
  /** Overrides the API version configured on the client. */
  apiVersion?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-11-27-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("\\") || raw.split("/").some((part) => part === ".." || part === ".")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Encode a multi-segment ARM resource identifier while keeping its slashes. */
function encodeResourceUri(value: string): string {
  const segments = value.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("resourceUri must not be empty");
  }
  return segments.map((segment) => encodeSegment(segment)).join("/");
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

function errorCodeOf(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: unknown }).error;
    if (error && typeof error === "object" && "code" in error) {
      const code = (error as { code?: unknown }).code;
      if (typeof code === "string") {
        return code;
      }
    }
  }
  return undefined;
}

/**
 * Typed client for the Azure VM Insights Onboarding API.
 *
 * @example
 * const client = new OrchidClient();
 * const status = await client.getOnboardingStatus(
 *   "/subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Compute/virtualMachines/vm1"
 * );
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  /**
   * `GET /{resourceUri}/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default`
   *
   * Retrieves the VM Insights onboarding status for the specified resource or scope.
   */
  async getOnboardingStatus(
    resourceUri: string,
    params: GetOnboardingStatusParams = {}
  ): Promise<VMInsightsOnboardingStatus> {
    const path = `/${encodeResourceUri(resourceUri)}/providers/Microsoft.Insights/vmInsightsOnboardingStatuses/default`;
    return this.request<VMInsightsOnboardingStatus>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      params
    );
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
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed,
          errorCodeOf(parsed)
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
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
