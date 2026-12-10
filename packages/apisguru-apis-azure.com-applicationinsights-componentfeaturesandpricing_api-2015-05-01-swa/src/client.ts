/**
 * Zero-dependency TypeScript SDK for Azure Application Insights component
 * features and pricing (`Microsoft.Insights`, api-version `2015-05-01`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/currentbillingfeatures",
    operationId: "ComponentCurrentBillingFeatures_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/currentbillingfeatures",
    operationId: "ComponentCurrentBillingFeatures_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/featurecapabilities",
    operationId: "ComponentFeatureCapabilities_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/getavailablebillingfeatures",
    operationId: "ComponentAvailableFeatures_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/quotastatus",
    operationId: "ComponentQuotaStatus_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One Application Insights component feature capability. */
export interface ApplicationInsightsComponentFeatureCapability {
  readonly Description?: string;
  readonly MeterId?: string;
  readonly MeterRateFrequency?: string;
  readonly Name?: string;
  readonly Unit?: string;
  readonly Value?: string;
}

/** One pricing feature of an Application Insights component. */
export interface ApplicationInsightsComponentFeature {
  readonly Capabilities?: readonly ApplicationInsightsComponentFeatureCapability[];
  readonly FeatureName?: string;
  readonly IsHidden?: boolean;
  readonly IsMainFeature?: boolean;
  readonly MeterId?: string;
  readonly MeterRateFrequency?: string;
  readonly ResouceId?: string;
  readonly SupportedAddonFeatures?: string;
  readonly Title?: string;
}

/** An Application Insights component available features. */
export interface ApplicationInsightsComponentAvailableFeatures {
  readonly Result?: readonly ApplicationInsightsComponentFeature[];
}

/** An Application Insights component daily data volume cap. */
export interface ApplicationInsightsComponentDataVolumeCap {
  readonly Cap?: number;
  readonly MaxHistoryCap?: number;
  readonly ResetTime?: number;
  readonly StopSendNotificationWhenHitCap?: boolean;
  readonly StopSendNotificationWhenHitThreshold?: boolean;
  readonly WarningThreshold?: number;
}

/** An Application Insights component billing features. */
export interface ApplicationInsightsComponentBillingFeatures {
  readonly CurrentBillingFeatures?: readonly string[];
  readonly DataVolumeCap?: ApplicationInsightsComponentDataVolumeCap;
}

/** An Application Insights component feature capabilities. */
export interface ApplicationInsightsComponentFeatureCapabilities {
  readonly AnalyticsIntegration?: boolean;
  readonly ApiAccessLevel?: string;
  readonly ApplicationMap?: boolean;
  readonly BurstThrottlePolicy?: string;
  readonly DailyCap?: number;
  readonly DailyCapResetTime?: number;
  readonly LiveStreamMetrics?: boolean;
  readonly MetadataClass?: string;
  readonly MultipleStepWebTest?: boolean;
  readonly OpenSchema?: boolean;
  readonly PowerBIIntegration?: boolean;
  readonly ProactiveDetection?: boolean;
  readonly SupportExportData?: boolean;
  readonly ThrottleRate?: number;
  readonly TrackingType?: string;
  readonly WorkItemIntegration?: boolean;
}

/** An Application Insights component daily data volume cap status. */
export interface ApplicationInsightsComponentQuotaStatus {
  readonly AppId?: string;
  readonly ExpirationTime?: string;
  readonly ShouldBeThrottled?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Path parameters shared by every operation of this API. */
export interface ComponentParams {
  /** The ID of the target subscription. */
  subscriptionId: string;
  /** The name of the resource group. The name is case insensitive. */
  resourceGroupName: string;
  /** The name of the Application Insights component resource. */
  resourceName: string;
  /** The API version to use for this operation. */
  apiVersion?: string;
}

/** Options accepted by `ComponentCurrentBillingFeatures_Update`. */
export interface UpdateBillingFeaturesParams extends ComponentParams {
  /** Properties that need to be specified to update billing features. */
  body: ApplicationInsightsComponentBillingFeatures;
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
const DEFAULT_API_VERSION = "2015-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for the Application Insights component features and pricing API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const status = await client.componentQuotaStatusGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   resourceName: "component",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /**
   * `GET .../currentbillingfeatures` — returns current billing features for an
   * Application Insights component.
   */
  async componentCurrentBillingFeaturesGet(
    params: ComponentParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentBillingFeatures> {
    return this.request<ApplicationInsightsComponentBillingFeatures>(
      "GET",
      `${this.componentPath(params)}/currentbillingfeatures`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../currentbillingfeatures` — updates current billing features for an
   * Application Insights component.
   */
  async componentCurrentBillingFeaturesUpdate(
    params: UpdateBillingFeaturesParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentBillingFeatures> {
    return this.request<ApplicationInsightsComponentBillingFeatures>(
      "PUT",
      `${this.componentPath(params)}/currentbillingfeatures`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `GET .../featurecapabilities` — returns feature capabilities of the
   * Application Insights component.
   */
  async componentFeatureCapabilitiesGet(
    params: ComponentParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentFeatureCapabilities> {
    return this.request<ApplicationInsightsComponentFeatureCapabilities>(
      "GET",
      `${this.componentPath(params)}/featurecapabilities`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../getavailablebillingfeatures` — returns all available features of
   * the Application Insights component.
   */
  async componentAvailableFeaturesGet(
    params: ComponentParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentAvailableFeatures> {
    return this.request<ApplicationInsightsComponentAvailableFeatures>(
      "GET",
      `${this.componentPath(params)}/getavailablebillingfeatures`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../quotastatus` — returns daily data volume cap (quota) status for an
   * Application Insights component.
   */
  async componentQuotaStatusGet(
    params: ComponentParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentQuotaStatus> {
    return this.request<ApplicationInsightsComponentQuotaStatus>(
      "GET",
      `${this.componentPath(params)}/quotastatus`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private componentPath(params: ComponentParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Insights/components" +
      `/${encodeSegment(params.resourceName, "resourceName")}`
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
