/**
 * Zero-dependency TypeScript SDK for the Azure CDN Web Application Firewall
 * management API (`apisguru-apis-azure.com-cdn-cdnwebapplicationfirewall-2019-06-15-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/CdnWebApplicationFirewallManagedRuleSets",
    operationId: "ManagedRuleSets_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies",
    operationId: "Policies_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}",
    operationId: "Policies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}",
    operationId: "Policies_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}",
    operationId: "Policies_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}",
    operationId: "Policies_CreateOrUpdate",
  },
];

/** API version sent as the required `api-version` query parameter. */
export const API_VERSION = "2019-06-15-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Describes an ARM resource id for an endpoint linked to a policy. */
export interface CdnEndpoint {
  readonly id?: string;
}

/** A single match condition of a custom or rate-limit rule. */
export interface MatchCondition {
  readonly matchVariable: string;
  readonly operator: string;
  readonly matchValue: readonly string[];
  readonly negateCondition?: boolean;
  readonly selector?: string;
  readonly transforms?: readonly string[];
}

/** A custom WAF rule. */
export interface CustomRule {
  readonly name: string;
  readonly priority: number;
  readonly matchConditions: readonly MatchCondition[];
  readonly action?: string;
  readonly enabledState?: string;
}

/** A rate limiting rule. */
export interface RateLimitRule extends CustomRule {
  readonly rateLimitThreshold: number;
  readonly rateLimitDurationInMinutes: number;
}

/** Override for a single managed rule. */
export interface ManagedRuleOverride {
  readonly ruleId: string;
  readonly action?: string;
  readonly enabledState?: string;
}

/** Override for a managed rule group. */
export interface ManagedRuleGroupOverride {
  readonly ruleGroupName: string;
  readonly rules?: readonly ManagedRuleOverride[];
}

/** A managed rule set applied to a policy. */
export interface ManagedRuleSet {
  readonly ruleSetType: string;
  readonly ruleSetVersion: string;
  readonly anomalyScore?: number;
  readonly ruleGroupOverrides?: readonly ManagedRuleGroupOverride[];
}

/** Global configuration of a WAF policy. */
export interface PolicySettings {
  readonly enabledState?: string;
  readonly mode?: string;
  readonly defaultRedirectUrl?: string;
  readonly defaultCustomBlockResponseStatusCode?: number;
  readonly defaultCustomBlockResponseBody?: string;
}

/** Properties of a CDN WAF policy. */
export interface CdnWebApplicationFirewallPolicyProperties {
  readonly policySettings?: PolicySettings;
  readonly customRules?: { readonly rules?: readonly CustomRule[] };
  readonly rateLimitRules?: { readonly rules?: readonly RateLimitRule[] };
  readonly managedRules?: { readonly managedRuleSets?: readonly ManagedRuleSet[] };
  readonly endpointLinks?: readonly CdnEndpoint[];
  readonly provisioningState?: string;
  readonly resourceState?: string;
}

/** Pricing tier of a policy. */
export interface Sku {
  readonly name?: string;
}

/** A CDN WAF policy resource. */
export interface CdnWebApplicationFirewallPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly sku: Sku;
  readonly properties?: CdnWebApplicationFirewallPolicyProperties;
}

/** Paged list of WAF policies. */
export interface CdnWebApplicationFirewallPolicyList {
  readonly value?: readonly CdnWebApplicationFirewallPolicy[];
  readonly nextLink?: string;
}

/** Definition of a single managed rule. */
export interface ManagedRuleDefinition {
  readonly ruleId?: string;
  readonly description?: string;
}

/** Definition of a managed rule group. */
export interface ManagedRuleGroupDefinition {
  readonly ruleGroupName?: string;
  readonly description?: string;
  readonly rules?: readonly ManagedRuleDefinition[];
}

/** Properties of a managed rule set definition. */
export interface ManagedRuleSetDefinitionProperties {
  readonly provisioningState?: string;
  readonly ruleSetType?: string;
  readonly ruleSetVersion?: string;
  readonly ruleGroups?: readonly ManagedRuleGroupDefinition[];
}

/** A managed rule set definition. */
export interface ManagedRuleSetDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly sku?: Sku;
  readonly properties?: ManagedRuleSetDefinitionProperties;
}

/** Paged list of managed rule set definitions. */
export interface ManagedRuleSetDefinitionList {
  readonly value?: readonly ManagedRuleSetDefinition[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Overrides the OpenAPI `api-version` query parameter. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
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

/** Path parameters shared by every operation of a subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Path parameters identifying a single policy. */
export interface PolicyParams extends ResourceGroupParams {
  readonly policyName: string;
}

/** Body parameters for `Policies_CreateOrUpdate` (PUT). */
export interface CreateOrUpdatePolicyParams extends PolicyParams {
  readonly policy: CdnWebApplicationFirewallPolicy;
}

/** Body parameters for `Policies_Update` (PATCH). */
export interface UpdatePolicyParams extends PolicyParams {
  readonly parameters: { readonly tags?: Readonly<Record<string, string>> };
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ARM_ROOT = "/subscriptions";
const ARM_PROVIDER = "/providers/Microsoft.Cdn";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Invalid path parameter (path traversal blocked): ${value}`);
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
 * Typed client for the Azure CDN Web Application Firewall management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.listPolicies({ subscriptionId: "subid", resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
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

  private policyPath(params: PolicyParams): string {
    return `${ARM_ROOT}/${segment(params.subscriptionId)}/resourceGroups/${segment(
      params.resourceGroupName
    )}${ARM_PROVIDER}/CdnWebApplicationFirewallPolicies/${segment(params.policyName)}`;
  }

  /** `ManagedRuleSets_List` — lists all available managed rule sets. */
  async listManagedRuleSets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ManagedRuleSetDefinitionList> {
    const path = `${ARM_ROOT}/${segment(params.subscriptionId)}${ARM_PROVIDER}/CdnWebApplicationFirewallManagedRuleSets`;
    return this.request<ManagedRuleSetDefinitionList>("GET", path, {}, undefined, options);
  }

  /** `Policies_List` — lists all protection policies within a resource group. */
  async listPolicies(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<CdnWebApplicationFirewallPolicyList> {
    const path = `${ARM_ROOT}/${segment(params.subscriptionId)}/resourceGroups/${segment(
      params.resourceGroupName
    )}${ARM_PROVIDER}/CdnWebApplicationFirewallPolicies`;
    return this.request<CdnWebApplicationFirewallPolicyList>("GET", path, {}, undefined, options);
  }

  /** `Policies_Get` — retrieves a protection policy by name. */
  async getPolicy(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<CdnWebApplicationFirewallPolicy> {
    return this.request<CdnWebApplicationFirewallPolicy>("GET", this.policyPath(params), {}, undefined, options);
  }

  /** `Policies_CreateOrUpdate` — creates or updates a policy (long running operation). */
  async createOrUpdatePolicy(
    params: CreateOrUpdatePolicyParams,
    options: RequestOptions = {}
  ): Promise<CdnWebApplicationFirewallPolicy> {
    return this.request<CdnWebApplicationFirewallPolicy>(
      "PUT",
      this.policyPath(params),
      {},
      params.policy,
      options
    );
  }

  /** `Policies_Update` — patches an existing policy (long running operation). */
  async updatePolicy(
    params: UpdatePolicyParams,
    options: RequestOptions = {}
  ): Promise<CdnWebApplicationFirewallPolicy> {
    return this.request<CdnWebApplicationFirewallPolicy>(
      "PATCH",
      this.policyPath(params),
      {},
      params.parameters,
      options
    );
  }

  /** `Policies_Delete` — deletes a policy. */
  async deletePolicy(params: PolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.policyPath(params), {}, undefined, options);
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
