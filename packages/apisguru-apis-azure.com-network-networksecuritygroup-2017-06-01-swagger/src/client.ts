/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Group REST API (2017-06-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface SecurityRuleProperties {
  access?: "Allow" | "Deny";
  description?: string;
  destinationAddressPrefix?: string;
  destinationAddressPrefixes?: string[];
  destinationPortRange?: string;
  destinationPortRanges?: string[];
  direction?: "Inbound" | "Outbound";
  priority?: number;
  protocol?: "Tcp" | "Udp" | "*";
  provisioningState?: string;
  sourceAddressPrefix?: string;
  sourceAddressPrefixes?: string[];
  sourcePortRange?: string;
  sourcePortRanges?: string[];
}

export interface SecurityRule extends Resource {
  etag?: string;
  properties?: SecurityRuleProperties;
}

export interface NetworkSecurityGroupProperties {
  defaultSecurityRules?: SecurityRule[];
  networkInterfaces?: { id?: string }[];
  provisioningState?: string;
  resourceGuid?: string;
  securityRules?: SecurityRule[];
  subnets?: { id?: string }[];
}

export interface NetworkSecurityGroup extends Resource {
  etag?: string;
  properties?: NetworkSecurityGroupProperties;
}

export interface NetworkSecurityGroupListResult {
  nextLink?: string;
  value?: NetworkSecurityGroup[];
}

export interface SecurityRuleListResult {
  nextLink?: string;
  value?: SecurityRule[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiVersion?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface NetworkSecurityGroupScope extends ResourceGroupScope {
  networkSecurityGroupName: string;
}

export interface SecurityRuleScope extends NetworkSecurityGroupScope {
  securityRuleName: string;
}

export interface DefaultSecurityRuleScope extends NetworkSecurityGroupScope {
  defaultSecurityRuleName: string;
}

export interface GetNetworkSecurityGroupParams extends NetworkSecurityGroupScope {
  expand?: string;
}

export interface CreateNetworkSecurityGroupParams extends NetworkSecurityGroupScope {
  body: NetworkSecurityGroup;
}

export interface CreateSecurityRuleParams extends SecurityRuleScope {
  body: SecurityRule;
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

const NSG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
    operationId: "NetworkSecurityGroups_ListAll",
  },
  {
    method: "GET",
    path: NSG_BASE,
    operationId: "NetworkSecurityGroups_List",
  },
  {
    method: "DELETE",
    path: `${NSG_BASE}/{networkSecurityGroupName}`,
    operationId: "NetworkSecurityGroups_Delete",
  },
  {
    method: "GET",
    path: `${NSG_BASE}/{networkSecurityGroupName}`,
    operationId: "NetworkSecurityGroups_Get",
  },
  {
    method: "PUT",
    path: `${NSG_BASE}/{networkSecurityGroupName}`,
    operationId: "NetworkSecurityGroups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: `${NSG_BASE}/{networkSecurityGroupName}/defaultSecurityRules`,
    operationId: "DefaultSecurityRules_List",
  },
  {
    method: "GET",
    path: `${NSG_BASE}/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`,
    operationId: "DefaultSecurityRules_Get",
  },
  {
    method: "GET",
    path: `${NSG_BASE}/{networkSecurityGroupName}/securityRules`,
    operationId: "SecurityRules_List",
  },
  {
    method: "DELETE",
    path: `${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
    operationId: "SecurityRules_Delete",
  },
  {
    method: "GET",
    path: `${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
    operationId: "SecurityRules_Get",
  },
  {
    method: "PUT",
    path: `${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
    operationId: "SecurityRules_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-06-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string | undefined>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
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

export class NetworkSecurityGroupClient {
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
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

  /** Gets all network security groups in a subscription. */
  async listAll(params: SubscriptionScope): Promise<NetworkSecurityGroupListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<NetworkSecurityGroupListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Gets all network security groups in a resource group. */
  async list(params: ResourceGroupScope): Promise<NetworkSecurityGroupListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<NetworkSecurityGroupListResult | undefined>(
      "GET",
      buildPath(NSG_BASE, { subscriptionId, resourceGroupName }),
      {}
    );
  }

  /** Deletes the specified network security group. */
  async delete(params: NetworkSecurityGroupScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkSecurityGroupName = requireValue("networkSecurityGroupName", params.networkSecurityGroupName);
    await this.request<undefined>(
      "DELETE",
      buildPath(`${NSG_BASE}/{networkSecurityGroupName}`, {
        subscriptionId,
        resourceGroupName,
        networkSecurityGroupName,
      }),
      {}
    );
  }

  /** Gets the specified network security group. */
  async get(params: GetNetworkSecurityGroupParams): Promise<NetworkSecurityGroup | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkSecurityGroupName = requireValue("networkSecurityGroupName", params.networkSecurityGroupName);
    return this.request<NetworkSecurityGroup | undefined>(
      "GET",
      buildPath(`${NSG_BASE}/{networkSecurityGroupName}`, {
        subscriptionId,
        resourceGroupName,
        networkSecurityGroupName,
      }),
      { $expand: params.expand }
    );
  }

  /** Creates or updates a network security group in the specified resource group. */
  async createOrUpdate(params: CreateNetworkSecurityGroupParams): Promise<NetworkSecurityGroup | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkSecurityGroupName = requireValue("networkSecurityGroupName", params.networkSecurityGroupName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<NetworkSecurityGroup | undefined>(
      "PUT",
      buildPath(`${NSG_BASE}/{networkSecurityGroupName}`, {
        subscriptionId,
        resourceGroupName,
        networkSecurityGroupName,
      }),
      {},
      params.body
    );
  }

  /** Gets all default security rules in a network security group. */
  async listDefaultSecurityRules(params: NetworkSecurityGroupScope): Promise<SecurityRuleListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkSecurityGroupName = requireValue("networkSecurityGroupName", params.networkSecurityGroupName);
    return this.request<SecurityRuleListResult | undefined>(
      "GET",
      buildPath(`${NSG_BASE}/{networkSecurityGroupName}/defaultSecurityRules`, {
        subscriptionId,
        resourceGroupName,
        networkSecurityGroupName,
      }),
      {}
    );
  }

  /** Get the specified default network security rule. */
  async getDefaultSecurityRule(params: DefaultSecurityRuleScope): Promise<SecurityRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkSecurityGroupName = requireValue("networkSecurityGroupName", params.networkSecurityGroupName);
    const defaultSecurityRuleName = requireValue("defaultSecurityRuleName", params.defaultSecurityRuleName);
    return this.request<SecurityRule | undefined>(
      "GET",
      buildPath(`${NSG_BASE}/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`, {
        subscriptionId,
        resourceGroupName,
        networkSecurityGroupName,
        defaultSecurityRuleName,
      }),
      {}
    );
  }

  /** Gets all security rules in a network security group. */
  async listSecurityRules(params: NetworkSecurityGroupScope): Promise<SecurityRuleListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkSecurityGroupName = requireValue("networkSecurityGroupName", params.networkSecurityGroupName);
    return this.request<SecurityRuleListResult | undefined>(
      "GET",
      buildPath(`${NSG_BASE}/{networkSecurityGroupName}/securityRules`, {
        subscriptionId,
        resourceGroupName,
        networkSecurityGroupName,
      }),
      {}
    );
  }

  /** Deletes the specified network security rule. */
  async deleteSecurityRule(params: SecurityRuleScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkSecurityGroupName = requireValue("networkSecurityGroupName", params.networkSecurityGroupName);
    const securityRuleName = requireValue("securityRuleName", params.securityRuleName);
    await this.request<undefined>(
      "DELETE",
      buildPath(`${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`, {
        subscriptionId,
        resourceGroupName,
        networkSecurityGroupName,
        securityRuleName,
      }),
      {}
    );
  }

  /** Get the specified network security rule. */
  async getSecurityRule(params: SecurityRuleScope): Promise<SecurityRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkSecurityGroupName = requireValue("networkSecurityGroupName", params.networkSecurityGroupName);
    const securityRuleName = requireValue("securityRuleName", params.securityRuleName);
    return this.request<SecurityRule | undefined>(
      "GET",
      buildPath(`${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`, {
        subscriptionId,
        resourceGroupName,
        networkSecurityGroupName,
        securityRuleName,
      }),
      {}
    );
  }

  /** Creates or updates a security rule in the specified network security group. */
  async createOrUpdateSecurityRule(params: CreateSecurityRuleParams): Promise<SecurityRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const networkSecurityGroupName = requireValue("networkSecurityGroupName", params.networkSecurityGroupName);
    const securityRuleName = requireValue("securityRuleName", params.securityRuleName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<SecurityRule | undefined>(
      "PUT",
      buildPath(`${NSG_BASE}/{networkSecurityGroupName}/securityRules/{securityRuleName}`, {
        subscriptionId,
        resourceGroupName,
        networkSecurityGroupName,
        securityRuleName,
      }),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): NetworkSecurityGroupClient {
  return new NetworkSecurityGroupClient(options);
}
