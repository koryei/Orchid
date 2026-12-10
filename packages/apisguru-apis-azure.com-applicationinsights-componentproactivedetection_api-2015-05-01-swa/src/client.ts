/**
 * Zero-dependency TypeScript SDK for the Azure Application Insights
 * ProactiveDetection configuration API
 * (`apisguru-apis-azure.com-applicationinsights-componentproactivedetection_api-2015-05-01-swa`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs",
    operationId: "ProactiveDetectionConfigurations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}",
    operationId: "ProactiveDetectionConfigurations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs/{ConfigurationId}",
    operationId: "ProactiveDetectionConfigurations_Update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Static definitions of a ProactiveDetection rule (identical for every component). */
export interface ApplicationInsightsComponentProactiveDetectionConfigurationRuleDefinitions {
  /** The rule description. */
  Description?: string;
  /** The rule name as displayed in the UI. */
  DisplayName?: string;
  /** URL with additional information about the rule. */
  HelpUrl?: string;
  /** Whether the rule is enabled by default. */
  IsEnabledByDefault?: boolean;
  /** Whether the rule is hidden from the UI. */
  IsHidden?: boolean;
  /** Whether the rule is in preview. */
  IsInPreview?: boolean;
  /** The rule name. */
  Name?: string;
  /** Whether email notifications are supported for this rule. */
  SupportsEmailNotifications?: boolean;
}

/** Properties that define a ProactiveDetection configuration. */
export interface ApplicationInsightsComponentProactiveDetectionConfiguration {
  /** Custom email addresses for this rule notifications. */
  CustomEmails?: string[];
  /** Whether this rule is enabled by the user. */
  Enabled?: boolean;
  /** The last time this rule was updated. */
  LastUpdatedTime?: string;
  /** The rule name. */
  Name?: string;
  /** Static definitions of the rule. */
  RuleDefinitions?: ApplicationInsightsComponentProactiveDetectionConfigurationRuleDefinitions;
  /** Whether notifications should be sent to subscription owners. */
  SendEmailsToSubscriptionOwners?: boolean;
}

/** A list of ProactiveDetection configurations. */
export type ApplicationInsightsComponentProactiveDetectionConfigurationListResult =
  ApplicationInsightsComponentProactiveDetectionConfiguration[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** ARM API version, defaults to `2015-05-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Default resource group name. */
  resourceGroupName?: string;
  /** Default Application Insights component name. */
  resourceName?: string;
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
export interface ComponentScope {
  /** The ID of the target subscription. */
  subscriptionId?: string;
  /** The name of the resource group. */
  resourceGroupName?: string;
  /** The name of the Application Insights component resource. */
  resourceName?: string;
}

/** Options accepted by `listConfigurations`. */
export type ListConfigurationsParams = ComponentScope;

/** Options accepted by `getConfiguration`. */
export interface GetConfigurationParams extends ComponentScope {
  /** The ProactiveDetection configuration ID. */
  configurationId: string;
}

/** Options accepted by `updateConfiguration`. */
export interface UpdateConfigurationParams extends GetConfigurationParams {
  /** Properties that need to be specified to update the configuration. */
  body: ApplicationInsightsComponentProactiveDetectionConfiguration;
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

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Application Insights ProactiveDetection configuration API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", resourceGroupName: "rg", resourceName: "app" });
 * const configs = await client.listConfigurations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  readonly resourceName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.resourceName = options.resourceName;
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

  private required(name: string, value: string | undefined): string {
    if (!value) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return value;
  }

  private scopePath(scope: ComponentScope): string {
    const subscription = encodeSegment(this.required("subscriptionId", scope.subscriptionId ?? this.subscriptionId));
    const resourceGroup = encodeSegment(
      this.required("resourceGroupName", scope.resourceGroupName ?? this.resourceGroupName)
    );
    const resource = encodeSegment(this.required("resourceName", scope.resourceName ?? this.resourceName));
    return `/subscriptions/${subscription}/resourceGroups/${resourceGroup}/providers/Microsoft.Insights/components/${resource}/ProactiveDetectionConfigs`;
  }

  /** `GET .../ProactiveDetectionConfigs` — list ProactiveDetection configurations of a component. */
  async listConfigurations(
    params: ListConfigurationsParams = {},
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentProactiveDetectionConfigurationListResult> {
    return this.request<ApplicationInsightsComponentProactiveDetectionConfigurationListResult>(
      "GET",
      this.scopePath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../ProactiveDetectionConfigs/{ConfigurationId}` — get one configuration. */
  async getConfiguration(
    params: GetConfigurationParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentProactiveDetectionConfiguration> {
    const id = encodeSegment(this.required("configurationId", params.configurationId));
    return this.request<ApplicationInsightsComponentProactiveDetectionConfiguration>(
      "GET",
      `${this.scopePath(params)}/${id}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT .../ProactiveDetectionConfigs/{ConfigurationId}` — update one configuration. */
  async updateConfiguration(
    params: UpdateConfigurationParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentProactiveDetectionConfiguration> {
    const id = encodeSegment(this.required("configurationId", params.configurationId));
    return this.request<ApplicationInsightsComponentProactiveDetectionConfiguration>(
      "PUT",
      `${this.scopePath(params)}/${id}`,
      {},
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
