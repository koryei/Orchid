/**
 * Zero-dependency TypeScript SDK for the Azure Web Apps Diagnostics API.
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import { PART_3 } from "./endpoints/part-3";
import {
  TokenRefreshGate,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  sanitizePathParam,
} from "./security";
import {
  ApiError,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type HostingEnvironmentScope,
  type QueryValue,
  type RequestOptions,
  type ResourceScope,
  type SiteScope,
  type SiteSlotScope,
  type TimeRange,
} from "./types";

export { ApiError };
export type * from "./types";

/** 100% of the operations defined in the OpenAPI document (22 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [...PART_1, ...PART_2, ...PART_3];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const WEB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Fill `{param}` placeholders, refusing unsafe values for each one. */
function fillTemplate(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(key, value);
  });
}

/** Typed client for the Azure Web Apps Diagnostics API. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly origin: string;
  private readonly token: string | undefined;
  private readonly tokenGate: TokenRefreshGate;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsed = new URL(baseUrl);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      throw new Error(`Unsupported protocol: ${parsed.protocol}`);
    }
    if (parsed.username !== "" || parsed.password !== "") {
      throw new Error("Credentials are not allowed in baseUrl");
    }
    this.baseUrl = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
    this.origin = parsed.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.tokenGate = new TokenRefreshGate();
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(name)] = sanitizeHeaderValue(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path (SSRF-safe). */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path) || path.startsWith("//")) {
      throw new Error("Absolute URLs are not allowed");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials are not allowed in URL");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Drop the cached OAuth token so the next request refreshes it. */
  invalidateToken(): void {
    this.tokenGate.invalidate();
  }

  /** Generic operation runner: resolves one endpoint row and issues the request. */
  call(
    operationId: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = fillTemplate(endpoint.path, pathParams);
    return this.request(endpoint.method, path, query, options);
  }

  /** `GET .../hostingEnvironments/{name}/detectors`. */
  listHostingEnvironmentDetectorResponses(
    params: HostingEnvironmentScope,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call("Diagnostics_ListHostingEnvironmentDetectorResponses", scopeParams(params), {}, options);
  }

  /** `GET .../hostingEnvironments/{name}/detectors/{detectorName}`. */
  getHostingEnvironmentDetectorResponse(
    params: HostingEnvironmentScope & { detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_GetHostingEnvironmentDetectorResponse",
      { ...scopeParams(params), detectorName: params.detectorName },
      rangeQuery(params),
      options
    );
  }

  /** `GET .../sites/{siteName}/detectors`. */
  listSiteDetectorResponses(params: SiteScope, options: RequestOptions = {}): Promise<unknown> {
    return this.call("Diagnostics_ListSiteDetectorResponses", scopeParams(params), {}, options);
  }

  /** `GET .../sites/{siteName}/detectors/{detectorName}`. */
  getSiteDetectorResponse(
    params: SiteScope & { detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_GetSiteDetectorResponse",
      { ...scopeParams(params), detectorName: params.detectorName },
      rangeQuery(params),
      options
    );
  }

  /** `GET .../sites/{siteName}/diagnostics`. */
  listSiteDiagnosticCategories(params: SiteScope, options: RequestOptions = {}): Promise<unknown> {
    return this.call("Diagnostics_ListSiteDiagnosticCategories", scopeParams(params), {}, options);
  }

  /** `GET .../sites/{siteName}/diagnostics/{diagnosticCategory}`. */
  getSiteDiagnosticCategory(
    params: SiteScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_GetSiteDiagnosticCategory",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory },
      {},
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticCategory}/analyses`. */
  listSiteAnalyses(
    params: SiteScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_ListSiteAnalyses",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory },
      {},
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticCategory}/analyses/{analysisName}`. */
  getSiteAnalysis(
    params: SiteScope & { diagnosticCategory: string; analysisName: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_GetSiteAnalysis",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory, analysisName: params.analysisName },
      {},
      options
    );
  }

  /** `POST .../diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`. */
  executeSiteAnalysis(
    params: SiteScope & { diagnosticCategory: string; analysisName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_ExecuteSiteAnalysis",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory, analysisName: params.analysisName },
      rangeQuery(params),
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticCategory}/detectors`. */
  listSiteDetectors(
    params: SiteScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_ListSiteDetectors",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory },
      {},
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticCategory}/detectors/{detectorName}`. */
  getSiteDetector(
    params: SiteScope & { diagnosticCategory: string; detectorName: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_GetSiteDetector",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory, detectorName: params.detectorName },
      {},
      options
    );
  }

  /** `POST .../diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`. */
  executeSiteDetector(
    params: SiteScope & { diagnosticCategory: string; detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_ExecuteSiteDetector",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory, detectorName: params.detectorName },
      rangeQuery(params),
      options
    );
  }

  /** `GET .../sites/{siteName}/slots/{slot}/detectors`. */
  listSiteDetectorResponsesSlot(params: SiteSlotScope, options: RequestOptions = {}): Promise<unknown> {
    return this.call("Diagnostics_ListSiteDetectorResponsesSlot", scopeParams(params), {}, options);
  }

  /** `GET .../slots/{slot}/detectors/{detectorName}`. */
  getSiteDetectorResponseSlot(
    params: SiteSlotScope & { detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_GetSiteDetectorResponseSlot",
      { ...scopeParams(params), detectorName: params.detectorName },
      rangeQuery(params),
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics`. */
  listSiteDiagnosticCategoriesSlot(params: SiteSlotScope, options: RequestOptions = {}): Promise<unknown> {
    return this.call("Diagnostics_ListSiteDiagnosticCategoriesSlot", scopeParams(params), {}, options);
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}`. */
  getSiteDiagnosticCategorySlot(
    params: SiteSlotScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_GetSiteDiagnosticCategorySlot",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory },
      {},
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/analyses`. */
  listSiteAnalysesSlot(
    params: SiteSlotScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_ListSiteAnalysesSlot",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory },
      {},
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`. */
  getSiteAnalysisSlot(
    params: SiteSlotScope & { diagnosticCategory: string; analysisName: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_GetSiteAnalysisSlot",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory, analysisName: params.analysisName },
      {},
      options
    );
  }

  /** `POST .../slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`. */
  executeSiteAnalysisSlot(
    params: SiteSlotScope & { diagnosticCategory: string; analysisName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_ExecuteSiteAnalysisSlot",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory, analysisName: params.analysisName },
      rangeQuery(params),
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/detectors`. */
  listSiteDetectorsSlot(
    params: SiteSlotScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_ListSiteDetectorsSlot",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory },
      {},
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`. */
  getSiteDetectorSlot(
    params: SiteSlotScope & { diagnosticCategory: string; detectorName: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_GetSiteDetectorSlot",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory, detectorName: params.detectorName },
      {},
      options
    );
  }

  /** `POST .../slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`. */
  executeSiteDetectorSlot(
    params: SiteSlotScope & { diagnosticCategory: string; detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "Diagnostics_ExecuteSiteDetectorSlot",
      { ...scopeParams(params), diagnosticCategory: params.diagnosticCategory, detectorName: params.detectorName },
      rangeQuery(params),
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined && this.token.length > 0) {
      return this.token;
    }
    if (this.tokenProvider) {
      return this.tokenGate.token(this.tokenProvider);
    }
    return undefined;
  }

  private async readBody(response: Response): Promise<string> {
    const declared = Number(response.headers.get("content-length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    const text = await response.text();
    if (text.length > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    return text;
  }

  private parseBody(text: string, ok: boolean): unknown {
    if (text.length === 0) {
      return undefined;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, undefined);
      }
      return undefined;
    }
    try {
      return sanitizeJsonValue(parsed);
    } catch {
      throw new ApiError("Malformed JSON response", ok ? 200 : 502, undefined);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const token = await this.resolveToken();
    const secrets = token === undefined ? [] : [token];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = this.parseBody(await this.readBody(response), response.ok);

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
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed", secrets));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message, secrets));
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

function scopeParams(params: ResourceScope & { siteName?: string; slot?: string; name?: string }): Record<string, string> {
  const out: Record<string, string> = {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
  };
  if (params.siteName !== undefined) out.siteName = params.siteName;
  if (params.slot !== undefined) out.slot = params.slot;
  if (params.name !== undefined) out.name = params.name;
  return out;
}

function rangeQuery(params: TimeRange): Record<string, QueryValue> {
  return { startTime: params.startTime, endTime: params.endTime, timeGrain: params.timeGrain };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export { WEB as ARM_WEB_PREFIX };
