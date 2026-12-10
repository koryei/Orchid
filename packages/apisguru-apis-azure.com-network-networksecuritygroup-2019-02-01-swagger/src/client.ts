/**
 * Zero-dependency TypeScript SDK for the Azure Network Security Group
 * management API (`2019-02-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const NSG_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}";

/** 100% of the operations defined in the NetworkSecurityGroup OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
    operationId: "NetworkSecurityGroups_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
    operationId: "NetworkSecurityGroups_List",
  },
  { method: "DELETE", path: `${NSG_ROOT}`, operationId: "NetworkSecurityGroups_Delete" },
  { method: "GET", path: `${NSG_ROOT}`, operationId: "NetworkSecurityGroups_Get" },
  { method: "PATCH", path: `${NSG_ROOT}`, operationId: "NetworkSecurityGroups_UpdateTags" },
  { method: "PUT", path: `${NSG_ROOT}`, operationId: "NetworkSecurityGroups_CreateOrUpdate" },
  { method: "GET", path: `${NSG_ROOT}/defaultSecurityRules`, operationId: "DefaultSecurityRules_List" },
  {
    method: "GET",
    path: `${NSG_ROOT}/defaultSecurityRules/{defaultSecurityRuleName}`,
    operationId: "DefaultSecurityRules_Get",
  },
  { method: "GET", path: `${NSG_ROOT}/securityRules`, operationId: "SecurityRules_List" },
  { method: "DELETE", path: `${NSG_ROOT}/securityRules/{securityRuleName}`, operationId: "SecurityRules_Delete" },
  { method: "GET", path: `${NSG_ROOT}/securityRules/{securityRuleName}`, operationId: "SecurityRules_Get" },
  {
    method: "PUT",
    path: `${NSG_ROOT}/securityRules/{securityRuleName}`,
    operationId: "SecurityRules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource fields. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Tags object used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Security rule resource properties. */
export interface SecurityRulePropertiesFormat {
  readonly access: "Allow" | "Deny";
  readonly description?: string;
  readonly destinationAddressPrefix?: string;
  readonly destinationAddressPrefixes?: readonly string[];
  readonly destinationPortRange?: string;
  readonly destinationPortRanges?: readonly string[];
  readonly direction: "Inbound" | "Outbound";
  readonly priority?: number;
  readonly protocol: "Tcp" | "Udp" | "Icmp" | "Esp" | "*";
  readonly provisioningState?: string;
  readonly sourceAddressPrefix?: string;
  readonly sourceAddressPrefixes?: readonly string[];
  readonly sourcePortRange?: string;
  readonly sourcePortRanges?: readonly string[];
}

/** Network security rule. */
export interface SecurityRule extends ResourceBase {
  readonly etag?: string;
  readonly properties?: SecurityRulePropertiesFormat;
}

/** Response for the ListSecurityRule API call. */
export interface SecurityRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SecurityRule[];
}

/** Network security group resource properties. */
export interface NetworkSecurityGroupPropertiesFormat {
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly securityRules?: readonly SecurityRule[];
}

/** Network security group resource. */
export interface NetworkSecurityGroup extends ResourceBase {
  readonly etag?: string;
  readonly properties?: NetworkSecurityGroupPropertiesFormat;
}

/** Response for the ListNetworkSecurityGroups API call. */
export interface NetworkSecurityGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkSecurityGroup[];
}

/** Constructor options for {@link NetworkSecurityGroupClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-02-01`. */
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(key, value);
    })
    .replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Network Security Group management API.
 *
 * @example
 * const client = new NetworkSecurityGroupClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.networkSecurityGroupsListAll(subscriptionId);
 */
export class NetworkSecurityGroupClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`. */
  async networkSecurityGroupsListAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups", {
      subscriptionId,
    });
    return this.send<NetworkSecurityGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`. */
  async networkSecurityGroupsList(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroupListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups",
      { subscriptionId, resourceGroupName }
    );
    return this.send<NetworkSecurityGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE` on a network security group. */
  async networkSecurityGroupsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(NSG_ROOT, { subscriptionId, resourceGroupName, networkSecurityGroupName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET` on a network security group. */
  async networkSecurityGroupsGet(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    params: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    const path = fillPath(NSG_ROOT, { subscriptionId, resourceGroupName, networkSecurityGroupName });
    return this.send<NetworkSecurityGroup>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `PATCH` network security group tags. */
  async networkSecurityGroupsUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    const path = fillPath(NSG_ROOT, { subscriptionId, resourceGroupName, networkSecurityGroupName });
    return this.send<NetworkSecurityGroup>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT` (create or update) a network security group. */
  async networkSecurityGroupsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    body: NetworkSecurityGroup,
    options: RequestOptions = {}
  ): Promise<NetworkSecurityGroup> {
    const path = fillPath(NSG_ROOT, { subscriptionId, resourceGroupName, networkSecurityGroupName });
    return this.send<NetworkSecurityGroup>("PUT", path, { body, signal: options.signal });
  }

  /** `GET` the default security rules of a network security group. */
  async defaultSecurityRulesList(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    const path = fillPath(`${NSG_ROOT}/defaultSecurityRules`, {
      subscriptionId,
      resourceGroupName,
      networkSecurityGroupName,
    });
    return this.send<SecurityRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `GET` one default security rule. */
  async defaultSecurityRulesGet(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    defaultSecurityRuleName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = fillPath(`${NSG_ROOT}/defaultSecurityRules/{defaultSecurityRuleName}`, {
      subscriptionId,
      resourceGroupName,
      networkSecurityGroupName,
      defaultSecurityRuleName,
    });
    return this.send<SecurityRule>("GET", path, { signal: options.signal });
  }

  /** `GET` the security rules of a network security group. */
  async securityRulesList(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRuleListResult> {
    const path = fillPath(`${NSG_ROOT}/securityRules`, {
      subscriptionId,
      resourceGroupName,
      networkSecurityGroupName,
    });
    return this.send<SecurityRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE` a security rule. */
  async securityRulesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${NSG_ROOT}/securityRules/{securityRuleName}`, {
      subscriptionId,
      resourceGroupName,
      networkSecurityGroupName,
      securityRuleName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET` a security rule. */
  async securityRulesGet(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = fillPath(`${NSG_ROOT}/securityRules/{securityRuleName}`, {
      subscriptionId,
      resourceGroupName,
      networkSecurityGroupName,
      securityRuleName,
    });
    return this.send<SecurityRule>("GET", path, { signal: options.signal });
  }

  /** `PUT` (create or update) a security rule. */
  async securityRulesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    networkSecurityGroupName: string,
    securityRuleName: string,
    body: SecurityRule,
    options: RequestOptions = {}
  ): Promise<SecurityRule> {
    const path = fillPath(`${NSG_ROOT}/securityRules/{securityRuleName}`, {
      subscriptionId,
      resourceGroupName,
      networkSecurityGroupName,
      securityRuleName,
    });
    return this.send<SecurityRule>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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

/** Convenience factory mirroring `new NetworkSecurityGroupClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkSecurityGroupClient {
  return new NetworkSecurityGroupClient(options);
}
