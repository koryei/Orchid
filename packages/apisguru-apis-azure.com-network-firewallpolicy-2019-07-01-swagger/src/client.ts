/**
 * Zero-dependency TypeScript SDK for the Azure Network Firewall Policy REST API (2019-07-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface SubResource {
  id?: string;
}

export interface Resource extends SubResource {
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

export type ThreatIntelMode = "Alert" | "Deny" | "Off";

export type FirewallPolicyRuleType = "FirewallPolicyNatRule" | "FirewallPolicyFilterRule";

export type FirewallPolicyRuleConditionType = "ApplicationRuleCondition" | "NetworkRuleCondition";

export type FirewallPolicyFilterRuleActionType = "Allow" | "Deny" | "Alert ";

export type FirewallPolicyNatRuleActionType = "DNAT" | "SNAT";

export type ApplicationProtocolType = "Http" | "Https";

export type NetworkProtocol = "TCP" | "UDP" | "Any" | "ICMP";

export interface FirewallPolicyPropertiesFormat {
  basePolicy?: SubResource;
  childPolicies?: SubResource[];
  firewalls?: SubResource[];
  provisioningState?: ProvisioningState;
  ruleGroups?: SubResource[];
  threatIntelMode?: ThreatIntelMode;
}

export interface FirewallPolicy extends Resource {
  etag?: string;
  properties?: FirewallPolicyPropertiesFormat;
}

export interface FirewallPolicyListResult {
  nextLink?: string;
  value?: FirewallPolicy[];
}

export interface FirewallPolicyRule {
  name?: string;
  priority?: number;
  ruleType: FirewallPolicyRuleType;
}

export interface FirewallPolicyRuleCondition {
  description?: string;
  name?: string;
  ruleConditionType: FirewallPolicyRuleConditionType;
}

export interface FirewallPolicyRuleConditionApplicationProtocol {
  port?: number;
  protocolType?: ApplicationProtocolType;
}

export interface ApplicationRuleCondition extends FirewallPolicyRuleCondition {
  destinationAddresses?: string[];
  fqdnTags?: string[];
  protocols?: FirewallPolicyRuleConditionApplicationProtocol[];
  sourceAddresses?: string[];
  targetFqdns?: string[];
}

export interface NetworkRuleCondition extends FirewallPolicyRuleCondition {
  destinationAddresses?: string[];
  destinationPorts?: string[];
  ipProtocols?: NetworkProtocol[];
  sourceAddresses?: string[];
}

export interface FirewallPolicyFilterRuleAction {
  type?: FirewallPolicyFilterRuleActionType;
}

export interface FirewallPolicyNatRuleAction {
  type?: FirewallPolicyNatRuleActionType;
}

export interface FirewallPolicyFilterRule extends FirewallPolicyRule {
  action?: FirewallPolicyFilterRuleAction;
  ruleConditions?: FirewallPolicyRuleCondition[];
}

export interface FirewallPolicyNatRule extends FirewallPolicyRule {
  action?: FirewallPolicyNatRuleAction;
  ruleCondition?: FirewallPolicyRuleCondition;
  translatedAddress?: string;
  translatedPort?: string;
}

export interface FirewallPolicyRuleGroupProperties {
  priority?: number;
  provisioningState?: ProvisioningState;
  rules?: FirewallPolicyRule[];
}

export interface FirewallPolicyRuleGroup extends SubResource {
  etag?: string;
  name?: string;
  properties?: FirewallPolicyRuleGroupProperties;
  type?: string;
}

export interface FirewallPolicyRuleGroupListResult {
  nextLink?: string;
  value?: FirewallPolicyRuleGroup[];
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface FirewallPolicyScope extends ResourceGroupScope {
  firewallPolicyName: string;
}

export interface RuleGroupScope extends FirewallPolicyScope {
  ruleGroupName: string;
}

export interface GetFirewallPolicyParams extends FirewallPolicyScope {
  expand?: string;
}

export interface CreateFirewallPolicyParams extends FirewallPolicyScope {
  body: FirewallPolicy;
}

export interface UpdateFirewallPolicyTagsParams extends FirewallPolicyScope {
  body: TagsObject;
}

export interface CreateRuleGroupParams extends RuleGroupScope {
  body: FirewallPolicyRuleGroup;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-07-01";

/**
 * Encodes a single path template parameter. Values may legitimately contain
 * slashes (for example a resource group path), so each segment is encoded
 * individually after rejecting traversal, backslash, CRLF and NUL sequences.
 */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Unsafe path parameter: empty value");
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw new Error(`Unsafe path parameter: malformed escape in ${raw}`);
  }
  if (/[\\\r\n\u0000]/.test(decoded)) {
    throw new Error(`Unsafe path parameter: control character in ${raw}`);
  }
  const segments = decoded.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: path traversal in ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FirewallPolicyClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Gets all the Firewall Policies in a subscription. */
  async listAllFirewallPolicies(params: SubscriptionScope): Promise<FirewallPolicyListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<FirewallPolicyListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Lists all Firewall Policies in a resource group. */
  async listFirewallPolicies(params: ResourceGroupScope): Promise<FirewallPolicyListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<FirewallPolicyListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** Gets the specified Firewall Policy. */
  async getFirewallPolicy(params: GetFirewallPolicyParams): Promise<FirewallPolicy | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const firewallPolicyName = requireValue("firewallPolicyName", params.firewallPolicyName);
    return this.request<FirewallPolicy | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
        { subscriptionId, resourceGroupName, firewallPolicyName }
      ),
      { $expand: params.expand }
    );
  }

  /** Creates or updates the specified Firewall Policy. */
  async createOrUpdateFirewallPolicy(
    params: CreateFirewallPolicyParams
  ): Promise<FirewallPolicy | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const firewallPolicyName = requireValue("firewallPolicyName", params.firewallPolicyName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<FirewallPolicy | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
        { subscriptionId, resourceGroupName, firewallPolicyName }
      ),
      {},
      params.body
    );
  }

  /** Updates Firewall Policy tags. */
  async updateFirewallPolicyTags(
    params: UpdateFirewallPolicyTagsParams
  ): Promise<FirewallPolicy | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const firewallPolicyName = requireValue("firewallPolicyName", params.firewallPolicyName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<FirewallPolicy | undefined>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
        { subscriptionId, resourceGroupName, firewallPolicyName }
      ),
      {},
      params.body
    );
  }

  /** Deletes the specified Firewall Policy. */
  async deleteFirewallPolicy(params: FirewallPolicyScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const firewallPolicyName = requireValue("firewallPolicyName", params.firewallPolicyName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
        { subscriptionId, resourceGroupName, firewallPolicyName }
      ),
      {}
    );
  }

  /** Lists all FirewallPolicyRuleGroups in a FirewallPolicy resource. */
  async listRuleGroups(params: FirewallPolicyScope): Promise<FirewallPolicyRuleGroupListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const firewallPolicyName = requireValue("firewallPolicyName", params.firewallPolicyName);
    return this.request<FirewallPolicyRuleGroupListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups",
        { subscriptionId, resourceGroupName, firewallPolicyName }
      ),
      {}
    );
  }

  /** Gets the specified FirewallPolicyRuleGroup. */
  async getRuleGroup(params: RuleGroupScope): Promise<FirewallPolicyRuleGroup | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const firewallPolicyName = requireValue("firewallPolicyName", params.firewallPolicyName);
    const ruleGroupName = requireValue("ruleGroupName", params.ruleGroupName);
    return this.request<FirewallPolicyRuleGroup | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
        { subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName }
      ),
      {}
    );
  }

  /** Creates or updates the specified FirewallPolicyRuleGroup. */
  async createOrUpdateRuleGroup(params: CreateRuleGroupParams): Promise<FirewallPolicyRuleGroup | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const firewallPolicyName = requireValue("firewallPolicyName", params.firewallPolicyName);
    const ruleGroupName = requireValue("ruleGroupName", params.ruleGroupName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<FirewallPolicyRuleGroup | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
        { subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName }
      ),
      {},
      params.body
    );
  }

  /** Deletes the specified FirewallPolicyRuleGroup. */
  async deleteRuleGroup(params: RuleGroupScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const firewallPolicyName = requireValue("firewallPolicyName", params.firewallPolicyName);
    const ruleGroupName = requireValue("ruleGroupName", params.ruleGroupName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
        { subscriptionId, resourceGroupName, firewallPolicyName, ruleGroupName }
      ),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): FirewallPolicyClient {
  return new FirewallPolicyClient(options);
}
