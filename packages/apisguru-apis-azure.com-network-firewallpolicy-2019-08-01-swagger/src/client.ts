/**
 * Zero-dependency TypeScript SDK for the Azure Network Firewall Policy API
 * (`apisguru-apis-azure.com-network-firewallpolicy-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const PROVIDERS = "/providers/Microsoft.Network/firewallPolicies";
const POLICIES = `${SUBSCRIPTIONS}${PROVIDERS}`;
const POLICIES_BY_GROUP = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}${PROVIDERS}`;
const POLICY = `${POLICIES_BY_GROUP}/{firewallPolicyName}`;
const RULE_GROUPS = `${POLICY}/ruleGroups`;
const RULE_GROUP = `${RULE_GROUPS}/{ruleGroupName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: POLICIES, operationId: "FirewallPolicies_ListAll" },
  { method: "GET", path: POLICIES_BY_GROUP, operationId: "FirewallPolicies_List" },
  { method: "DELETE", path: POLICY, operationId: "FirewallPolicies_Delete" },
  { method: "GET", path: POLICY, operationId: "FirewallPolicies_Get" },
  { method: "PATCH", path: POLICY, operationId: "FirewallPolicies_UpdateTags" },
  { method: "PUT", path: POLICY, operationId: "FirewallPolicies_CreateOrUpdate" },
  { method: "GET", path: RULE_GROUPS, operationId: "FirewallPolicyRuleGroups_List" },
  { method: "DELETE", path: RULE_GROUP, operationId: "FirewallPolicyRuleGroups_Delete" },
  { method: "GET", path: RULE_GROUP, operationId: "FirewallPolicyRuleGroups_Get" },
  { method: "PUT", path: RULE_GROUP, operationId: "FirewallPolicyRuleGroups_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** JSON object payload exchanged with the Azure Network management API. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version query value (default `2019-08-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  bearerToken?: string;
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

/** Extra query parameters accepted by `FirewallPolicies_Get`. */
export interface GetFirewallPolicyOptions extends RequestOptions {
  /** Expands referenced resources. */
  expand?: string;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the Azure Network Firewall Policy API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const policies = await client.listFirewallPolicies("subid", "rg1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `FirewallPolicies_ListAll` — all Firewall Policies in a subscription. */
  listAllFirewallPolicies(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "GET",
      `${SUBSCRIPTIONS.replace("{subscriptionId}", segment(subscriptionId))}${PROVIDERS}`,
      {},
      options
    );
  }

  /** `FirewallPolicies_List` — all Firewall Policies in a resource group. */
  listFirewallPolicies(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request("GET", this.policyPath(subscriptionId, resourceGroupName, null), {}, options);
  }

  /** `FirewallPolicies_Delete` — deletes the specified Firewall Policy. */
  deleteFirewallPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "DELETE",
      this.policyPath(subscriptionId, resourceGroupName, firewallPolicyName),
      {},
      options
    );
  }

  /** `FirewallPolicies_Get` — gets the specified Firewall Policy. */
  getFirewallPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    options: GetFirewallPolicyOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "GET",
      this.policyPath(subscriptionId, resourceGroupName, firewallPolicyName),
      { $expand: options.expand },
      options
    );
  }

  /** `FirewallPolicies_UpdateTags` — updates the tags of a Firewall Policy. */
  updateFirewallPolicyTags(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "PATCH",
      this.policyPath(subscriptionId, resourceGroupName, firewallPolicyName),
      {},
      options,
      body
    );
  }

  /** `FirewallPolicies_CreateOrUpdate` — creates or updates a Firewall Policy. */
  createOrUpdateFirewallPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "PUT",
      this.policyPath(subscriptionId, resourceGroupName, firewallPolicyName),
      {},
      options,
      body
    );
  }

  /** `FirewallPolicyRuleGroups_List` — rule groups of a Firewall Policy. */
  listRuleGroups(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "GET",
      `${this.policyPath(subscriptionId, resourceGroupName, firewallPolicyName)}/ruleGroups`,
      {},
      options
    );
  }

  /** `FirewallPolicyRuleGroups_Delete` — deletes a rule group. */
  deleteRuleGroup(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    ruleGroupName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "DELETE",
      this.ruleGroupPath(subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName),
      {},
      options
    );
  }

  /** `FirewallPolicyRuleGroups_Get` — gets a rule group. */
  getRuleGroup(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    ruleGroupName: string,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "GET",
      this.ruleGroupPath(subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName),
      {},
      options
    );
  }

  /** `FirewallPolicyRuleGroups_CreateOrUpdate` — creates or updates a rule group. */
  createOrUpdateRuleGroup(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    ruleGroupName: string,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request(
      "PUT",
      this.ruleGroupPath(subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName),
      {},
      options,
      body
    );
  }

  private policyPath(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string | null
  ): string {
    const head = `${SUBSCRIPTIONS.replace(
      "{subscriptionId}",
      segment(subscriptionId)
    )}/resourceGroups/${segment(resourceGroupName)}${PROVIDERS}`;
    return firewallPolicyName === null ? head : `${head}/${segment(firewallPolicyName)}`;
  }

  private ruleGroupPath(
    subscriptionId: string,
    resourceGroupName: string,
    firewallPolicyName: string,
    ruleGroupName: string
  ): string {
    return `${this.policyPath(
      subscriptionId,
      resourceGroupName,
      firewallPolicyName
    )}/ruleGroups/${segment(ruleGroupName)}`;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: JsonValue
  ): Promise<JsonValue | undefined> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
          return parsed as JsonValue | undefined;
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
