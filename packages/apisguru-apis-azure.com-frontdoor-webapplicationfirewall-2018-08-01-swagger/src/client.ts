/**
 * Zero-dependency TypeScript SDK for the Azure Front Door Web Application
 * Firewall policy management API
 * (`apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2018-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies";
const POLICY_PATH = `${POLICIES_PATH}/{policyName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: POLICIES_PATH, operationId: "Policies_List" },
  { method: "DELETE", path: POLICY_PATH, operationId: "Policies_Delete" },
  { method: "GET", path: POLICY_PATH, operationId: "Policies_Get" },
  { method: "PUT", path: POLICY_PATH, operationId: "Policies_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Type of action performed by a custom rule. */
export type ActionType = "Allow" | "Block" | "Log";

/** Rule type discriminator of a custom rule. */
export type RuleType = "MatchRule" | "RateLimitRule";

/** Variable matched by a match condition. */
export type MatchVariable =
  | "RemoteAddr"
  | "RequestMethod"
  | "QueryString"
  | "PostArgs"
  | "RequestUri"
  | "RequestHeader"
  | "RequestBody";

/** Operator applied by a match condition. */
export type OperatorType =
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
  | "EndsWith";

/** Transform applied before matching. */
export type TransformType =
  | "Lowercase"
  | "Uppercase"
  | "Trim"
  | "UrlDecode"
  | "UrlEncode"
  | "RemoveNulls"
  | "HtmlEntityDecode";

/** Enabled/disabled state of a policy. */
export type PolicyEnabledState = "Disabled" | "Enabled";

/** Detection or prevention mode of a policy. */
export type PolicyMode = "Prevention" | "Detection";

/** Read-only lifecycle state of a policy. */
export type PolicyResourceState =
  | "Creating"
  | "Enabling"
  | "Enabled"
  | "Disabling"
  | "Disabled"
  | "Deleting";

/** Define match conditions. */
export interface MatchCondition {
  readonly matchValue: readonly string[];
  readonly matchVariable: MatchVariable;
  readonly negateCondition?: boolean;
  readonly operator: OperatorType;
  readonly selector?: string;
}

/** Defines contents of a web application rule. */
export interface CustomRule {
  readonly action: ActionType;
  readonly etag?: string;
  readonly matchConditions: readonly MatchCondition[];
  readonly name?: string;
  readonly priority: number;
  readonly rateLimitDurationInMinutes?: number;
  readonly rateLimitThreshold?: number;
  readonly ruleType: RuleType;
  readonly transforms?: readonly TransformType[];
}

/** Defines contents of custom rules. */
export interface CustomRules {
  readonly rules?: readonly CustomRule[];
}

/** Azure managed provider override configuration. */
export interface AzureManagedOverrideRuleGroup {
  readonly action: ActionType;
  readonly ruleGroupOverride: "SqlInjection" | "XSS";
}

/** Base class for all types of ManagedRuleSet. */
export interface ManagedRuleSet {
  readonly priority?: number;
  readonly ruleSetType: string;
  readonly version?: number;
}

/** Describes the azure managed provider. */
export interface AzureManagedRuleSet extends ManagedRuleSet {
  readonly ruleGroupOverrides?: readonly AzureManagedOverrideRuleGroup[];
}

/** Defines ManagedRuleSets - array of managedRuleSet. */
export interface ManagedRuleSets {
  readonly ruleSets?: readonly ManagedRuleSet[];
}

/** Defines contents of a web application firewall global configuration. */
export interface PolicySettings {
  readonly enabledState?: PolicyEnabledState;
  readonly mode?: PolicyMode;
}

/** Defines web application firewall policy properties. */
export interface WebApplicationFirewallPolicyPropertiesFormat {
  readonly customRules?: CustomRules;
  readonly managedRules?: ManagedRuleSets;
  readonly policySettings?: PolicySettings;
  readonly provisioningState?: string;
  readonly resourceState?: PolicyResourceState;
}

/** Defines web application firewall policy. */
export interface WebApplicationFirewallPolicy {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: WebApplicationFirewallPolicyPropertiesFormat;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of the request to list WebApplicationFirewallPolicies. */
export interface WebApplicationFirewallPolicyListResult {
  readonly nextLink?: string;
  readonly value?: readonly WebApplicationFirewallPolicy[];
}

/** Error response returned when Front Door cannot process a request. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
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

/** Options accepted by `Policies_List`. */
export interface PoliciesListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-policy operations. */
export interface PolicyParams {
  subscriptionId: string;
  resourceGroupName: string;
  policyName: string;
  apiVersion?: string;
}

/** Options accepted by `Policies_CreateOrUpdate`. */
export interface PolicyCreateOrUpdateParams extends PolicyParams {
  body: WebApplicationFirewallPolicy;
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
const DEFAULT_API_VERSION = "2018-08-01";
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
 * Typed client for the Azure Front Door Web Application Firewall policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const policies = await client.policiesList({ subscriptionId, resourceGroupName });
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
   * `GET .../FrontDoorWebApplicationFirewallPolicies` — lists all of the
   * protection policies within a resource group.
   */
  async policiesList(
    params: PoliciesListParams,
    options: RequestOptions = {}
  ): Promise<WebApplicationFirewallPolicyListResult> {
    return this.request<WebApplicationFirewallPolicyListResult>(
      "GET",
      this.policiesPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET .../FrontDoorWebApplicationFirewallPolicies/{policyName}` — retrieve a
   * protection policy with the specified name within a resource group.
   */
  async policiesGet(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<WebApplicationFirewallPolicy> {
    return this.request<WebApplicationFirewallPolicy>(
      "GET",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../FrontDoorWebApplicationFirewallPolicies/{policyName}` — creates or
   * updates a policy with the specified rule set name within a resource group.
   */
  async policiesCreateOrUpdate(
    params: PolicyCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<WebApplicationFirewallPolicy> {
    return this.request<WebApplicationFirewallPolicy>(
      "PUT",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE .../FrontDoorWebApplicationFirewallPolicies/{policyName}` — deletes
   * a policy. The Azure API answers 200, 202 or 204 with no body.
   */
  async policiesDelete(params: PolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private policiesPath(params: PoliciesListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies"
    );
  }

  private policyPath(params: PolicyParams): string {
    return `${this.policiesPath(params)}/${encodeSegment(params.policyName, "policyName")}`;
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
