/**
 * Zero-dependency TypeScript SDK for the Azure Front Door Web Application
 * Firewall management API
 * (`apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2019-03-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the WebApplicationFirewallManagement document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets",
    operationId: "ManagedRuleSets_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies",
    operationId: "Policies_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
    operationId: "Policies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
    operationId: "Policies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
    operationId: "Policies_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tagged resource metadata shared by Azure resources. */
export interface ResourceMetadata {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Defines the action to take on a rule match. */
export type ActionType = "Allow" | "Block" | "Log" | "Redirect";

/** Describes if a managed rule is enabled or disabled. */
export type ManagedRuleEnabledState = "Disabled" | "Enabled";

/** Describes what transforms are applied before matching. */
export type TransformType = "Lowercase" | "Uppercase" | "Trim" | "UrlDecode" | "UrlEncode" | "RemoveNulls";

/** Defines a match condition. */
export interface MatchCondition {
  readonly matchValue: readonly string[];
  readonly matchVariable: string;
  readonly negateCondition?: boolean;
  readonly operator: string;
  readonly selector?: string;
  readonly transforms?: readonly TransformType[];
}

/** Defines the contents of a web application rule. */
export interface CustomRule {
  readonly action: ActionType;
  readonly enabledState?: string;
  readonly matchConditions: readonly MatchCondition[];
  readonly name?: string;
  readonly priority: number;
  readonly rateLimitDurationInMinutes?: number;
  readonly rateLimitThreshold?: number;
  readonly ruleType: string;
}

/** Defines the contents of custom rules. */
export interface CustomRuleList {
  readonly rules?: readonly CustomRule[];
}

/** Defines a managed rule override setting. */
export interface ManagedRuleOverride {
  readonly action?: ActionType;
  readonly enabledState?: ManagedRuleEnabledState;
  readonly ruleId: string;
}

/** Defines a managed rule group override setting. */
export interface ManagedRuleGroupOverride {
  readonly ruleGroupName: string;
  readonly rules?: readonly ManagedRuleOverride[];
}

/** Defines a managed rule set. */
export interface ManagedRuleSet {
  readonly ruleGroupOverrides?: readonly ManagedRuleGroupOverride[];
  readonly ruleSetType: string;
  readonly ruleSetVersion: string;
}

/** Defines the list of managed rule sets for a policy. */
export interface ManagedRuleSetList {
  readonly managedRuleSets?: readonly ManagedRuleSet[];
}

/** Top-level WebApplicationFirewallPolicy configuration settings. */
export interface PolicySettings {
  readonly customBlockResponseBody?: string;
  readonly customBlockResponseStatusCode?: number;
  readonly enabledState?: string;
  readonly mode?: string;
  readonly redirectUrl?: string;
}

/** Describes the Resource ID for a Frontend Endpoint. */
export interface FrontendEndpointLink {
  readonly id?: string;
}

/** Defines web application firewall policy properties. */
export interface WebApplicationFirewallPolicyProperties {
  readonly customRules?: CustomRuleList;
  readonly frontendEndpointLinks?: readonly FrontendEndpointLink[];
  readonly managedRules?: ManagedRuleSetList;
  readonly policySettings?: PolicySettings;
  readonly provisioningState?: string;
  readonly resourceState?: string;
}

/** Defines a web application firewall policy. */
export interface WebApplicationFirewallPolicy extends ResourceMetadata {
  readonly etag?: string;
  readonly properties?: WebApplicationFirewallPolicyProperties;
}

/** Defines a list of WebApplicationFirewallPolicies. */
export interface WebApplicationFirewallPolicyList {
  readonly nextLink?: string;
  readonly value?: readonly WebApplicationFirewallPolicy[];
}

/** Describes a managed rule definition. */
export interface ManagedRuleDefinition {
  readonly defaultAction?: ActionType;
  readonly defaultState?: ManagedRuleEnabledState;
  readonly description?: string;
  readonly ruleId?: string;
}

/** Describes a managed rule group. */
export interface ManagedRuleGroupDefinition {
  readonly description?: string;
  readonly ruleGroupName?: string;
  readonly rules?: readonly ManagedRuleDefinition[];
}

/** Properties for a managed rule set definition. */
export interface ManagedRuleSetDefinitionProperties {
  readonly provisioningState?: string;
  readonly ruleGroups?: readonly ManagedRuleGroupDefinition[];
  readonly ruleSetType?: string;
  readonly ruleSetVersion?: string;
}

/** Describes a managed rule set definition. */
export interface ManagedRuleSetDefinition extends ResourceMetadata {
  readonly properties?: ManagedRuleSetDefinitionProperties;
}

/** List of managed rule set definitions available for use in a policy. */
export interface ManagedRuleSetDefinitionList {
  readonly nextLink?: string;
  readonly value?: readonly ManagedRuleSetDefinition[];
}

/** Error response returned by the Front Door service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link WebApplicationFirewallClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-03-01`. */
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
  /** Cancels the request when aborted. */
  readonly signal?: AbortSignal;
  /** Overrides the `api-version` query value for this call only. */
  readonly apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-03-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies";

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
  readonly apiVersion?: string;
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

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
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
 * Typed client for the Azure Front Door Web Application Firewall API.
 *
 * @example
 * const client = new WebApplicationFirewallClient({ token: process.env.AZURE_TOKEN });
 * const policies = await client.listPolicies(subscriptionId, resourceGroupName);
 */
export class WebApplicationFirewallClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets` - lists all available managed rule sets. */
  async listManagedRuleSets(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ManagedRuleSetDefinitionList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets",
      { subscriptionId }
    );
    return this.send<ManagedRuleSetDefinitionList>("GET", path, {
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies` - lists protection policies in a resource group. */
  async listPolicies(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<WebApplicationFirewallPolicyList> {
    const path = fillPath(POLICIES_PATH, { subscriptionId, resourceGroupName });
    return this.send<WebApplicationFirewallPolicyList>("GET", path, {
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}` - deletes a policy. */
  async deletePolicy(
    subscriptionId: string,
    resourceGroupName: string,
    policyName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${POLICIES_PATH}/{policyName}`, { subscriptionId, resourceGroupName, policyName });
    await this.sendRaw("DELETE", path, { signal: options.signal, apiVersion: options.apiVersion });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}` - retrieves a protection policy. */
  async getPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    policyName: string,
    options: RequestOptions = {}
  ): Promise<WebApplicationFirewallPolicy> {
    const path = fillPath(`${POLICIES_PATH}/{policyName}`, { subscriptionId, resourceGroupName, policyName });
    return this.send<WebApplicationFirewallPolicy>("GET", path, {
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}` - creates or updates a policy. */
  async createOrUpdatePolicy(
    subscriptionId: string,
    resourceGroupName: string,
    policyName: string,
    body: WebApplicationFirewallPolicy,
    options: RequestOptions = {}
  ): Promise<WebApplicationFirewallPolicy> {
    const path = fillPath(`${POLICIES_PATH}/{policyName}`, { subscriptionId, resourceGroupName, policyName });
    return this.send<WebApplicationFirewallPolicy>("PUT", path, {
      body,
      signal: options.signal,
      apiVersion: options.apiVersion,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const apiVersion = options.apiVersion ?? this.apiVersion;
    const url = this.buildUrl(path, { ...options.query, "api-version": apiVersion });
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

/** Convenience factory mirroring `new WebApplicationFirewallClient(options)`. */
export function createClient(options: ClientOptions = {}): WebApplicationFirewallClient {
  return new WebApplicationFirewallClient(options);
}
