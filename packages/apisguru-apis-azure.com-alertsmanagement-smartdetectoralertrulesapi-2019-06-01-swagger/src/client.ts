/**
 * Zero-dependency TypeScript SDK for the Azure Alerts Management Service Resource
 * Provider (Smart Detector Alert Rules, api-version 2019-06-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RULES_BASE = "/subscriptions/{subscriptionId}/providers/microsoft.alertsManagement/smartDetectorAlertRules";
const GROUP_RULES_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules";
const RULE_PATH = `${GROUP_RULES_BASE}/{alertRuleName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: RULES_BASE, operationId: "SmartDetectorAlertRules_List" },
  { method: "GET", path: GROUP_RULES_BASE, operationId: "SmartDetectorAlertRules_ListByResourceGroup" },
  { method: "DELETE", path: RULE_PATH, operationId: "SmartDetectorAlertRules_Delete" },
  { method: "GET", path: RULE_PATH, operationId: "SmartDetectorAlertRules_Get" },
  { method: "PATCH", path: RULE_PATH, operationId: "SmartDetectorAlertRules_Patch" },
  { method: "PUT", path: RULE_PATH, operationId: "SmartDetectorAlertRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Alert rule severity. */
export type Severity = "Sev0" | "Sev1" | "Sev2" | "Sev3" | "Sev4";

/** Alert rule state. */
export type AlertRuleState = "Enabled" | "Disabled";

/** The Action Groups information, used by the alert rule. */
export interface ActionGroupsInformation {
  readonly groupIds: readonly string[];
  readonly customEmailSubject?: string;
  readonly customWebhookPayload?: string;
}

/** Optional throttling information for the alert rule. */
export interface ThrottlingInformation {
  readonly duration?: string;
}

/** The detector information. */
export interface Detector {
  readonly id: string;
  readonly name?: string;
  readonly description?: string;
  readonly imagePaths?: readonly string[];
  readonly supportedResourceTypes?: readonly string[];
  readonly parameters?: Record<string, object>;
}

/** The alert rule properties. */
export interface AlertRuleProperties {
  readonly state: AlertRuleState;
  readonly severity: Severity;
  readonly frequency: string;
  readonly detector: Detector;
  readonly scope: readonly string[];
  readonly actionGroups: ActionGroupsInformation;
  readonly description?: string;
  readonly throttling?: ThrottlingInformation;
}

/** An Azure resource object. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: object;
  readonly type?: string;
}

/** The alert rule information. */
export interface AlertRule extends AzureResource {
  readonly properties?: AlertRuleProperties;
}

/** The alert rule patch properties. */
export interface AlertRulePatchProperties {
  readonly actionGroups?: ActionGroupsInformation;
  readonly description?: string;
  readonly frequency?: string;
  readonly severity?: Severity;
  readonly state?: AlertRuleState;
  readonly throttling?: ThrottlingInformation;
}

/** The alert rule patch information. */
export interface AlertRulePatchObject {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AlertRulePatchProperties;
  readonly tags?: object;
  readonly type?: string;
}

/** List of Smart Detector alert rules. */
export interface AlertRulesList {
  readonly value?: readonly AlertRule[];
  readonly nextLink?: string;
}

/** Describe the format of an Error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
  expandDetector?: boolean;
}

/** Path parameters for the alert-rule routes. */
export interface AlertRuleParams {
  subscriptionId: string;
  resourceGroupName: string;
  alertRuleName: string;
}

/** Path parameters for the resource-group scoped list route. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Smart Detector Alert Rules API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const rules = await client.listAlertRules("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.alertsManagement/smartDetectorAlertRules`. */
  async listAlertRules(subscriptionId: string, options: RequestOptions = {}): Promise<AlertRulesList> {
    return this.request<AlertRulesList>("GET", RULES_BASE, { subscriptionId }, {}, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules`. */
  async listAlertRulesByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AlertRulesList> {
    return this.request<AlertRulesList>(
      "GET",
      GROUP_RULES_BASE,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE .../smartDetectorAlertRules/{alertRuleName}`. */
  async deleteAlertRule(params: AlertRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", RULE_PATH, rulePathParams(params), {}, options);
  }

  /** `GET .../smartDetectorAlertRules/{alertRuleName}`. */
  async getAlertRule(params: AlertRuleParams, options: RequestOptions = {}): Promise<AlertRule> {
    return this.request<AlertRule>("GET", RULE_PATH, rulePathParams(params), {}, options);
  }

  /** `PATCH .../smartDetectorAlertRules/{alertRuleName}`. */
  async patchAlertRule(
    params: AlertRuleParams,
    body: AlertRulePatchObject,
    options: RequestOptions = {}
  ): Promise<AlertRule> {
    return this.request<AlertRule>("PATCH", RULE_PATH, rulePathParams(params), {}, options, body);
  }

  /** `PUT .../smartDetectorAlertRules/{alertRuleName}`. */
  async createOrUpdateAlertRule(
    params: AlertRuleParams,
    body: AlertRule,
    options: RequestOptions = {}
  ): Promise<AlertRule> {
    return this.request<AlertRule>("PUT", RULE_PATH, rulePathParams(params), {}, options, body);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      ...(options.expandDetector === undefined ? {} : { expandDetector: options.expandDetector }),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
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
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function rulePathParams(params: AlertRuleParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    alertRuleName: params.alertRuleName,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
