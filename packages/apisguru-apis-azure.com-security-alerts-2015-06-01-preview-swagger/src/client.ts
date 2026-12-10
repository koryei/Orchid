/**
 * Zero-dependency TypeScript SDK for the Azure Security Center Alerts API
 * (`apisguru-apis-azure.com-security-alerts-2015-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Security Center Alerts OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts",
    operationId: "Alerts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
    operationId: "Alerts_ListSubscriptionLevelAlertsByRegion",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
    operationId: "Alerts_GetSubscriptionLevelAlert",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
    operationId: "Alerts_UpdateSubscriptionLevelAlertStateToDismiss",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
    operationId: "Alerts_UpdateSubscriptionLevelAlertStateToReactivate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts",
    operationId: "Alerts_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
    operationId: "Alerts_ListResourceGroupLevelAlertsByRegion",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
    operationId: "Alerts_GetResourceGroupLevelAlerts",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
    operationId: "Alerts_UpdateResourceGroupLevelAlertStateToDismiss",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
    operationId: "Alerts_UpdateResourceGroupLevelAlertStateToReactivate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Factors that increase our confidence that the alert is a true positive. */
export interface AlertConfidenceReason {
  readonly reason?: string;
  readonly type?: string;
}

/** Changing set of properties depending on the entity type. */
export interface AlertEntity {
  readonly type?: string;
  readonly [key: string]: unknown;
}

/** Changing set of properties depending on the alert type. */
export interface AlertExtendedProperties {
  readonly [key: string]: unknown;
}

/** Estimated severity of an alert. */
export type ReportedSeverity = "Silent" | "Information" | "Low" | "High";

/** Describes security alert properties. */
export interface AlertProperties {
  readonly actionTaken?: string;
  readonly alertDisplayName?: string;
  readonly alertName?: string;
  readonly associatedResource?: string;
  readonly canBeInvestigated?: boolean;
  readonly compromisedEntity?: string;
  readonly confidenceReasons?: readonly AlertConfidenceReason[];
  readonly confidenceScore?: number;
  readonly correlationKey?: string;
  readonly description?: string;
  readonly detectedTimeUtc?: string;
  readonly entities?: readonly AlertEntity[];
  readonly extendedProperties?: AlertExtendedProperties;
  readonly instanceId?: string;
  readonly isIncident?: boolean;
  readonly remediationSteps?: string;
  readonly reportedSeverity?: ReportedSeverity;
  readonly reportedTimeUtc?: string;
  readonly state?: string;
  readonly subscriptionId?: string;
  readonly systemSource?: string;
  readonly vendorName?: string;
  readonly workspaceArmId?: string;
}

/** Security alert. */
export interface Alert {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AlertProperties;
}

/** List of security alerts. */
export interface AlertList {
  readonly nextLink?: string;
  readonly value?: readonly Alert[];
}

/** Error details. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response structure. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** OData query options shared by the alert listing operations. */
export interface AlertListParams {
  readonly filter?: string;
  readonly select?: string;
  readonly expand?: string;
}

/** Constructor options for {@link SecurityAlertsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-06-01-preview`. */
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
const DEFAULT_API_VERSION = "2015-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Security Center Alerts management API.
 *
 * @example
 * const client = new SecurityAlertsClient({ token: process.env.AZURE_TOKEN });
 * const alerts = await client.listAlerts("00000000-0000-0000-0000-000000000000");
 */
export class SecurityAlertsClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts`. */
  async listAlerts(
    subscriptionId: string,
    params: AlertListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts", {
      subscriptionId,
    });
    return this.send<AlertList>("GET", path, {
      query: { "$filter": params.filter, "$select": params.select, "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts`. */
  async listSubscriptionLevelAlertsByRegion(
    subscriptionId: string,
    ascLocation: string,
    params: AlertListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
      { subscriptionId, ascLocation }
    );
    return this.send<AlertList>("GET", path, {
      query: { "$filter": params.filter, "$select": params.select, "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}`. */
  async getSubscriptionLevelAlert(
    subscriptionId: string,
    ascLocation: string,
    alertName: string,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
      { subscriptionId, ascLocation, alertName }
    );
    return this.send<Alert>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss`. */
  async dismissSubscriptionLevelAlert(
    subscriptionId: string,
    ascLocation: string,
    alertName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
      { subscriptionId, ascLocation, alertName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate`. */
  async reactivateSubscriptionLevelAlert(
    subscriptionId: string,
    ascLocation: string,
    alertName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
      { subscriptionId, ascLocation, alertName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts`. */
  async listAlertsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: AlertListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts",
      { subscriptionId, resourceGroupName }
    );
    return this.send<AlertList>("GET", path, {
      query: { "$filter": params.filter, "$select": params.select, "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts`. */
  async listResourceGroupLevelAlertsByRegion(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    params: AlertListParams = {},
    options: RequestOptions = {}
  ): Promise<AlertList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts",
      { subscriptionId, resourceGroupName, ascLocation }
    );
    return this.send<AlertList>("GET", path, {
      query: { "$filter": params.filter, "$select": params.select, "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}`. */
  async getResourceGroupLevelAlert(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    alertName: string,
    options: RequestOptions = {}
  ): Promise<Alert> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
      { subscriptionId, resourceGroupName, ascLocation, alertName }
    );
    return this.send<Alert>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss`. */
  async dismissResourceGroupLevelAlert(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    alertName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss",
      { subscriptionId, resourceGroupName, ascLocation, alertName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate`. */
  async reactivateResourceGroupLevelAlert(
    subscriptionId: string,
    resourceGroupName: string,
    ascLocation: string,
    alertName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate",
      { subscriptionId, resourceGroupName, ascLocation, alertName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new SecurityAlertsClient(options)`. */
export function createClient(options: ClientOptions = {}): SecurityAlertsClient {
  return new SecurityAlertsClient(options);
}
