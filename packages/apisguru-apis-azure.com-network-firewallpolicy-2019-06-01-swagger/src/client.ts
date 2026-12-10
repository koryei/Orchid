/**
 * Zero-dependency TypeScript SDK for the Azure Network Firewall Policy API
 * (`apisguru-apis-azure.com-network-firewallpolicy-2019-06-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies",
    operationId: "FirewallPolicies_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies",
    operationId: "FirewallPolicies_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
    operationId: "FirewallPolicies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
    operationId: "FirewallPolicies_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
    operationId: "FirewallPolicies_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
    operationId: "FirewallPolicies_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups",
    operationId: "FirewallPolicyRuleGroups_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
    operationId: "FirewallPolicyRuleGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
    operationId: "FirewallPolicyRuleGroups_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
    operationId: "FirewallPolicyRuleGroups_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template variables substituted into an operation path. */
export type PathParams = Readonly<Record<string, string>>;

/** The current provisioning state of a resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Operation mode for Threat Intel. */
export type AzureFirewallThreatIntelMode = "Alert" | "Deny" | "Off";

/** Discriminator values of a firewall policy rule. */
export type FirewallPolicyRuleType = "FirewallPolicyNatRule" | "FirewallPolicyFilterRule";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Firewall Policy definition. */
export interface FirewallPolicyPropertiesFormat {
  readonly basePolicy?: SubResource;
  readonly childPolicies?: readonly SubResource[];
  readonly firewalls?: readonly SubResource[];
  readonly provisioningState?: ProvisioningState;
  readonly ruleGroups?: readonly SubResource[];
  readonly threatIntelMode?: AzureFirewallThreatIntelMode;
}

/** FirewallPolicy Resource. */
export interface FirewallPolicy {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: FirewallPolicyPropertiesFormat;
}

/** Response for ListFirewallPolicies API service call. */
export interface FirewallPolicyListResult {
  readonly nextLink?: string;
  readonly value?: readonly FirewallPolicy[];
}

/** Properties of a firewall policy rule. */
export interface FirewallPolicyRule {
  readonly name?: string;
  readonly priority?: number;
  readonly ruleType?: FirewallPolicyRuleType;
}

/** Properties of the rule group. */
export interface FirewallPolicyRuleGroupProperties {
  readonly priority?: number;
  readonly provisioningState?: ProvisioningState;
  readonly rules?: readonly FirewallPolicyRule[];
}

/** Rule Group resource. */
export interface FirewallPolicyRuleGroup {
  readonly id?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: FirewallPolicyRuleGroupProperties;
}

/** Response for ListFirewallPolicyRuleGroups API service call. */
export interface FirewallPolicyRuleGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly FirewallPolicyRuleGroup[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaulting to the document version. */
  apiVersion?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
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

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}";
const RULE_GROUP_PATH = `${POLICY_PATH}/ruleGroups/{ruleGroupName}`;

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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network Firewall Policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policy = await client.getFirewallPolicy("subid", "rg1", "firewallPolicy");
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

  /** `GET` on the subscription-wide firewall policy collection. */
  async listAllFirewallPolicies(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<FirewallPolicyListResult> {
    return this.request<FirewallPolicyListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies",
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET` on the firewall policy collection of one resource group. */
  async listFirewallPolicies(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<FirewallPolicyListResult> {
    return this.request<FirewallPolicyListResult>(
      "GET",
      POLICY_PATH.replace("/{firewallPolicyName}", ""),
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `GET` a single firewall policy, optionally expanding referenced resources. */
  async getFirewallPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    params: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<FirewallPolicy> {
    return this.request<FirewallPolicy>(
      "GET",
      POLICY_PATH,
      { subscriptionId, resourceGroupName, firewallPolicyName },
      { "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `PUT` creates or updates a firewall policy. */
  async createOrUpdateFirewallPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    body: FirewallPolicy,
    options: RequestOptions = {}
  ): Promise<FirewallPolicy> {
    return this.request<FirewallPolicy>(
      "PUT",
      POLICY_PATH,
      { subscriptionId, resourceGroupName, firewallPolicyName },
      {},
      body,
      options
    );
  }

  /** `PATCH` updates the tags of a firewall policy. */
  async updateFirewallPolicyTags(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<FirewallPolicy> {
    return this.request<FirewallPolicy>(
      "PATCH",
      POLICY_PATH,
      { subscriptionId, resourceGroupName, firewallPolicyName },
      {},
      body,
      options
    );
  }

  /** `DELETE` a firewall policy. */
  async deleteFirewallPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      POLICY_PATH,
      { subscriptionId, resourceGroupName, firewallPolicyName },
      {},
      undefined,
      options
    );
  }

  /** `GET` the rule groups of a firewall policy. */
  async listFirewallPolicyRuleGroups(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    options: RequestOptions = {}
  ): Promise<FirewallPolicyRuleGroupListResult> {
    return this.request<FirewallPolicyRuleGroupListResult>(
      "GET",
      `${POLICY_PATH}/ruleGroups`,
      { subscriptionId, resourceGroupName, firewallPolicyName },
      {},
      undefined,
      options
    );
  }

  /** `GET` a single firewall policy rule group. */
  async getFirewallPolicyRuleGroup(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    ruleGroupName: string,
    options: RequestOptions = {}
  ): Promise<FirewallPolicyRuleGroup> {
    return this.request<FirewallPolicyRuleGroup>(
      "GET",
      RULE_GROUP_PATH,
      { subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName },
      {},
      undefined,
      options
    );
  }

  /** `PUT` creates or updates a firewall policy rule group. */
  async createOrUpdateFirewallPolicyRuleGroup(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    ruleGroupName: string,
    body: FirewallPolicyRuleGroup,
    options: RequestOptions = {}
  ): Promise<FirewallPolicyRuleGroup> {
    return this.request<FirewallPolicyRuleGroup>(
      "PUT",
      RULE_GROUP_PATH,
      { subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName },
      {},
      body,
      options
    );
  }

  /** `DELETE` a firewall policy rule group. */
  async deleteFirewallPolicyRuleGroup(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    ruleGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      RULE_GROUP_PATH,
      { subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName },
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
