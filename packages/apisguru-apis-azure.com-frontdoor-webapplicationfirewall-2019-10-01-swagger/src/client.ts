/**
 * Zero-dependency TypeScript SDK for the Azure Front Door Web Application
 * Firewall management API
 * (`apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2019-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const MANAGED_RULE_SETS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets";
const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies";
const POLICY_PATH = `${POLICIES_PATH}/{policyName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: MANAGED_RULE_SETS_PATH, operationId: "ManagedRuleSets_List" },
  { method: "GET", path: POLICIES_PATH, operationId: "Policies_List" },
  { method: "DELETE", path: POLICY_PATH, operationId: "Policies_Delete" },
  { method: "GET", path: POLICY_PATH, operationId: "Policies_Get" },
  { method: "PUT", path: POLICY_PATH, operationId: "Policies_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Defines the action to take on rule match. */
export type ActionType = "Allow" | "Block" | "Log" | "Redirect";

/** Describes if the managed rule is in enabled or disabled state. */
export type ManagedRuleEnabledState = "Disabled" | "Enabled";

/** Describes what transforms are applied before matching. */
export type TransformType = "Lowercase" | "Uppercase" | "Trim" | "UrlDecode" | "UrlEncode" | "RemoveNulls";

/** Common Azure resource representation. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Error response returned by the Front Door service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Resource ID of a Frontend Endpoint. */
export interface FrontendEndpointLink {
  readonly id?: string;
}

/** Exclude variables from managed rule evaluation. */
export interface ManagedRuleExclusion {
  readonly matchVariable: "RequestHeaderNames" | "RequestCookieNames" | "QueryStringArgNames" | "RequestBodyPostArgNames";
  readonly selector: string;
  readonly selectorMatchOperator: "Equals" | "Contains" | "StartsWith" | "EndsWith" | "EqualsAny";
}

/** One managed rule override inside a rule group override. */
export interface ManagedRuleOverride {
  readonly action?: ActionType;
  readonly enabledState?: ManagedRuleEnabledState;
  readonly exclusions?: readonly ManagedRuleExclusion[];
  readonly ruleId: string;
}

/** Managed rule group override settings. */
export interface ManagedRuleGroupOverride {
  readonly exclusions?: readonly ManagedRuleExclusion[];
  readonly ruleGroupName: string;
  readonly rules?: readonly ManagedRuleOverride[];
}

/** Defines a managed rule set. */
export interface ManagedRuleSet {
  readonly exclusions?: readonly ManagedRuleExclusion[];
  readonly ruleGroupOverrides?: readonly ManagedRuleGroupOverride[];
  readonly ruleSetType: string;
  readonly ruleSetVersion: string;
}

/** List of managed rule sets for a policy. */
export interface ManagedRuleSetList {
  readonly managedRuleSets?: readonly ManagedRuleSet[];
}

/** A match condition of a custom rule. */
export interface MatchCondition {
  readonly matchValue: readonly string[];
  readonly matchVariable:
    | "RemoteAddr"
    | "RequestMethod"
    | "QueryString"
    | "PostArgs"
    | "RequestUri"
    | "RequestHeader"
    | "RequestBody"
    | "Cookies"
    | "SocketAddr";
  readonly negateCondition?: boolean;
  readonly operator:
    | "Any"
    | "IPMatch"
    | "GeoMatch"
    | "Equal"
    | "Contains"
    | "LessThan"
    | "GreaterThan"
    | "LessThanOrEqual"
    | "GreaterThanOrEqual"
    | "BeginsWith"
    | "EndsWith"
    | "RegEx";
  readonly selector?: string;
  readonly transforms?: readonly TransformType[];
}

/** Defines the contents of a web application firewall custom rule. */
export interface CustomRule {
  readonly action: ActionType;
  readonly enabledState?: "Disabled" | "Enabled";
  readonly matchConditions: readonly MatchCondition[];
  readonly name?: string;
  readonly priority: number;
  readonly rateLimitDurationInMinutes?: number;
  readonly rateLimitThreshold?: number;
  readonly ruleType: "MatchRule" | "RateLimitRule";
}

/** Defines the contents of custom rules. */
export interface CustomRuleList {
  readonly rules?: readonly CustomRule[];
}

/** Top-level WebApplicationFirewallPolicy configuration settings. */
export interface PolicySettings {
  readonly customBlockResponseBody?: string;
  readonly customBlockResponseStatusCode?: number;
  readonly enabledState?: "Disabled" | "Enabled";
  readonly mode?: "Prevention" | "Detection";
  readonly redirectUrl?: string;
}

/** Defines web application firewall policy properties. */
export interface WebApplicationFirewallPolicyProperties {
  readonly customRules?: CustomRuleList;
  readonly frontendEndpointLinks?: readonly FrontendEndpointLink[];
  readonly managedRules?: ManagedRuleSetList;
  readonly policySettings?: PolicySettings;
  readonly provisioningState?: string;
  readonly resourceState?: "Creating" | "Enabling" | "Enabled" | "Disabling" | "Disabled" | "Deleting";
}

/** Defines a web application firewall policy. */
export interface WebApplicationFirewallPolicy extends Resource {
  readonly etag?: string;
  readonly properties?: WebApplicationFirewallPolicyProperties;
}

/** List of WebApplicationFirewallPolicy objects with a next-link. */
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
export interface ManagedRuleSetDefinition extends Resource {
  readonly properties?: ManagedRuleSetDefinitionProperties;
}

/** List of managed rule set definitions available for use in a policy. */
export interface ManagedRuleSetDefinitionList {
  readonly nextLink?: string;
  readonly value?: readonly ManagedRuleSetDefinition[];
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one web application firewall policy. */
export interface PolicyParams {
  readonly resourceGroupName: string;
  readonly policyName: string;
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
const DEFAULT_API_VERSION = "2019-10-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
 * Typed client for the Azure Front Door Web Application Firewall management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const policies = await client.listPolicies("myResourceGroup");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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

  /** `GET .../FrontDoorWebApplicationFirewallManagedRuleSets` — list all available managed rule sets. */
  async listManagedRuleSets(options: RequestOptions = {}): Promise<ManagedRuleSetDefinitionList> {
    return this.request<ManagedRuleSetDefinitionList>(
      "GET",
      MANAGED_RULE_SETS_PATH,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../FrontDoorWebApplicationFirewallPolicies` — list the policies in a resource group. */
  async listPolicies(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<WebApplicationFirewallPolicyList> {
    return this.request<WebApplicationFirewallPolicyList>(
      "GET",
      POLICIES_PATH,
      { resourceGroupName },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../FrontDoorWebApplicationFirewallPolicies/{policyName}` — retrieve one policy. */
  async getPolicy(params: PolicyParams, options: RequestOptions = {}): Promise<WebApplicationFirewallPolicy> {
    return this.request<WebApplicationFirewallPolicy>(
      "GET",
      POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../FrontDoorWebApplicationFirewallPolicies/{policyName}` — create or update a policy (long running). */
  async createOrUpdatePolicy(
    params: PolicyParams,
    body: WebApplicationFirewallPolicy,
    options: RequestOptions = {}
  ): Promise<WebApplicationFirewallPolicy> {
    return this.request<WebApplicationFirewallPolicy>(
      "PUT",
      POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../FrontDoorWebApplicationFirewallPolicies/{policyName}` — delete a policy (long running). */
  async deletePolicy(params: PolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      POLICY_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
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
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
