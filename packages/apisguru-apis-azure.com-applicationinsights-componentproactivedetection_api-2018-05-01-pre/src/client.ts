/**
 * Zero-dependency TypeScript SDK for the Azure Application Insights
 * ProactiveDetection configurations API (2018-05-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Static definition of a ProactiveDetection smart detection rule. */
export interface ProactiveDetectionRuleDefinitions {
  /** The rule description */
  Description?: string;
  /** The rule name as it is displayed in UI */
  DisplayName?: string;
  /** URL which displays additional info about the proactive detection rule */
  HelpUrl?: string;
  /** A flag indicating whether the rule is enabled by default */
  IsEnabledByDefault?: boolean;
  /** A flag indicating whether the rule is hidden (from the UI) */
  IsHidden?: boolean;
  /** A flag indicating whether the rule is in preview */
  IsInPreview?: boolean;
  /** The rule name */
  Name?: string;
  /** A flag indicating whether email notifications are supported for detections for this rule */
  SupportsEmailNotifications?: boolean;
}

/** Properties that define a ProactiveDetection configuration. */
export interface ProactiveDetectionConfigurationProperties {
  /** Custom email addresses for this rule notifications */
  CustomEmails?: string[];
  /** A flag that indicates whether this rule is enabled by the user */
  Enabled?: boolean;
  /** The last time this rule was updated */
  readonly LastUpdatedTime?: string;
  /** The rule name */
  readonly Name?: string;
  /** Static definitions of the ProactiveDetection configuration rule. */
  RuleDefinitions?: ProactiveDetectionRuleDefinitions;
  /** A flag that indicated whether notifications on this rule should be sent to subscription owners */
  SendEmailsToSubscriptionOwners?: boolean;
}

/** A ProactiveDetection configuration definition. */
export interface ProactiveDetectionConfiguration {
  /** Azure resource Id */
  readonly id?: string;
  /** Resource location */
  location?: string;
  /** Azure resource name */
  name?: string;
  /** Properties that define a ProactiveDetection configuration. */
  properties?: ProactiveDetectionConfigurationProperties;
  /** Azure resource type */
  readonly type?: string;
}

/** A list of ProactiveDetection configurations. */
export type ProactiveDetectionConfigurationListResult = ProactiveDetectionConfiguration[];

/** Path parameters shared by every ProactiveDetection operation. */
export interface ComponentScope {
  subscriptionId: string;
  resourceGroupName: string;
  resourceName: string;
}

/** Path parameters for operations addressing a single configuration. */
export interface ConfigurationScope extends ComponentScope {
  ConfigurationId: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  /** Azure AD bearer token (without the "Bearer " prefix). */
  accessToken?: string;
  /** Async token provider invoked before every attempt. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
  baseUrl?: string;
  apiVersion?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2018-05-01-preview";

const CONFIGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ProactiveDetectionConfigs";
const CONFIG_PATH = `${CONFIGS_PATH}/{ConfigurationId}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: CONFIGS_PATH,
    operationId: "ProactiveDetectionConfigurations_List",
  },
  {
    method: "GET",
    path: CONFIG_PATH,
    operationId: "ProactiveDetectionConfigurations_Get",
  },
  {
    method: "PUT",
    path: CONFIG_PATH,
    operationId: "ProactiveDetectionConfigurations_Update",
  },
];

function requireNonEmpty(value: string, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${name} is required`);
  }
  if (value.length > 90) {
    throw new Error(`${name} must be at most 90 characters`);
  }
  return value;
}

function encodePathParam(value: string, name: string): string {
  const raw = requireNonEmpty(value, name);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter for ${name}: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function buildUrl(baseUrl: string, pathTemplate: string, pathParams: Record<string, string>, apiVersion: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value, key);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${resolved}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  url.searchParams.set("api-version", apiVersion);
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ApplicationInsightsProactiveDetectionClient {
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.getAccessToken) {
      const token = await this.getAccessToken();
      if (token) return token;
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, this.apiVersion);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("accept", "application/json");
      const token = await this.resolveToken();
      if (token !== undefined && token !== "") {
        headers.set("authorization", `Bearer ${sanitizeHeaderValue(token)}`);
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("content-type", "application/json");
        payload = JSON.stringify(body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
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
    throw lastError;
  }

  /** Gets a list of ProactiveDetection configurations of an Application Insights component. */
  async proactiveDetectionConfigurationsList(
    scope: ComponentScope
  ): Promise<ProactiveDetectionConfigurationListResult> {
    const result = await this.request<ProactiveDetectionConfigurationListResult | undefined>(
      "GET",
      CONFIGS_PATH,
      {
        subscriptionId: scope.subscriptionId,
        resourceGroupName: scope.resourceGroupName,
        resourceName: scope.resourceName,
      }
    );
    return result ?? [];
  }

  /** Get the ProactiveDetection configuration for this configuration id. */
  async proactiveDetectionConfigurationsGet(
    scope: ConfigurationScope
  ): Promise<ProactiveDetectionConfiguration> {
    const result = await this.request<ProactiveDetectionConfiguration | undefined>(
      "GET",
      CONFIG_PATH,
      {
        subscriptionId: scope.subscriptionId,
        resourceGroupName: scope.resourceGroupName,
        resourceName: scope.resourceName,
        ConfigurationId: scope.ConfigurationId,
      }
    );
    return result ?? {};
  }

  /** Update the ProactiveDetection configuration for this configuration id. */
  async proactiveDetectionConfigurationsUpdate(
    scope: ConfigurationScope,
    body: ProactiveDetectionConfiguration
  ): Promise<ProactiveDetectionConfiguration> {
    const result = await this.request<ProactiveDetectionConfiguration | undefined>(
      "PUT",
      CONFIG_PATH,
      {
        subscriptionId: scope.subscriptionId,
        resourceGroupName: scope.resourceGroupName,
        resourceName: scope.resourceName,
        ConfigurationId: scope.ConfigurationId,
      },
      body
    );
    return result ?? {};
  }
}

export function createClient(options: ClientOptions = {}): ApplicationInsightsProactiveDetectionClient {
  return new ApplicationInsightsProactiveDetectionClient(options);
}
