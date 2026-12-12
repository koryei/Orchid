/**
 * Zero-dependency TypeScript SDK for the Azure Blockchain Service management API
 * (`apisguru-apis-azure.com-blockchain-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller-controlled value is validated by `./security` before it can
 * reach the network (path traversal, SSRF, header injection, prototype
 * pollution, oversized payloads and token leakage are all refused).
 */
import {
  assertEndpointPath,
  assertHeaderName,
  assertPathSegment,
  assertQuery,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  refreshAccessToken?: () => Promise<string>;
  fetch?: FetchLike;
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

/** Paged Azure Resource Manager collection envelope. */
export interface PagedCollection<T> {
  nextLink?: string;
  value?: T[];
}

/** Core resource identity fields. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

/** Top-level resource with location and tags. */
export interface TrackedResource extends Resource {
  location?: string;
  tags?: Record<string, string>;
}

/** IP range entry of a firewall rule. */
export interface FirewallRule {
  endIpAddress?: string;
  ruleName?: string;
  startIpAddress?: string;
}

/** Validator node capacity of a blockchain member. */
export interface BlockchainMemberNodesSku {
  capacity?: number;
}

/** Properties of a blockchain member. */
export interface BlockchainMemberProperties {
  consortium?: string;
  consortiumManagementAccountAddress?: string;
  consortiumManagementAccountPassword?: string;
  consortiumMemberDisplayName?: string;
  consortiumRole?: string;
  dns?: string;
  firewallRules?: FirewallRule[];
  password?: string;
  protocol?: string;
  provisioningState?: string;
  publicKey?: string;
  rootContractAddress?: string;
  userName?: string;
  validatorNodesSku?: BlockchainMemberNodesSku;
}

/** Sku of a blockchain member. */
export interface Sku {
  name?: string;
  tier?: string;
}

/** Blockchain member payload. */
export interface BlockchainMember extends TrackedResource {
  properties?: BlockchainMemberProperties;
  sku?: Sku;
}

/** Blockchain member update payload. */
export interface BlockchainMemberUpdate {
  properties?: {
    firewallRules?: FirewallRule[];
    password?: string;
    consortiumManagementAccountPassword?: string;
  };
  tags?: Record<string, string>;
}

/** Properties of a transaction node. */
export interface TransactionNodeProperties {
  dns?: string;
  firewallRules?: FirewallRule[];
  password?: string;
  provisioningState?: string;
  publicKey?: string;
  userName?: string;
}

/** Transaction node payload. */
export interface TransactionNode extends Resource {
  location?: string;
  properties?: TransactionNodeProperties;
}

/** Transaction node update payload. */
export interface TransactionNodeUpdate {
  properties?: {
    firewallRules?: FirewallRule[];
    password?: string;
  };
}

/** API key payload. */
export interface ApiKey {
  keyName?: string;
  value?: string;
}

/** Collection of API keys. */
export interface ApiKeyCollection {
  keys?: ApiKey[];
}

/** Consortium member approval entry. */
export interface ConsortiumMember {
  dateModified?: string;
  displayName?: string;
  joinDate?: string;
  name?: string;
  role?: string;
  status?: string;
  subscriptionId?: string;
}

/** Consortium descriptor. */
export interface Consortium {
  name?: string;
  protocol?: string;
}

/** Name availability response payload. */
export interface NameAvailability {
  message?: string;
  nameAvailable?: boolean;
  reason?: string;
}

/** Name availability request payload. */
export interface NameAvailabilityRequest {
  name?: string;
  type?: string;
}

/** Async operation result payload. */
export interface OperationResult {
  endTime?: string;
  name?: string;
  startTime?: string;
}

/** Resource provider operation payload. */
export interface ResourceProviderOperation {
  display?: {
    description?: string;
    operation?: string;
    provider?: string;
    resource?: string;
  };
  isDataAction?: boolean;
  name?: string;
  origin?: string;
}

/** Sku setting of a resource type. */
export interface SkuSetting {
  locations?: string[];
  name?: string;
  requiredFeatures?: string[];
  tier?: string;
}

/** Resource type Sku payload. */
export interface ResourceTypeSku {
  resourceType?: string;
  skus?: SkuSetting[];
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const MAX_RETRY_AFTER_MS = 2_000;

/*
 * Shared path fragments. Each template is used by both the public method that
 * builds the request and the SDK_ENDPOINTS manifest, so every path is written
 * exactly once.
 */
const P = "/providers/Microsoft.Blockchain";
const S = "/subscriptions/{subscriptionId}";
const M = `${S}/resourceGroups/{resourceGroupName}${P}/blockchainMembers/{blockchainMemberName}`;
const N = `${M}/transactionNodes/{transactionNodeName}`;
const L = `${S}${P}/locations/{locationName}`;

/** `[method, pathTemplate, operationId]` for 100% of the OpenAPI operations. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${P}/operations`, "Operations_List"],
  ["GET", `${S}${P}/blockchainMembers`, "BlockchainMembers_ListAll"],
  ["GET", `${L}/blockchainMemberOperationResults/{operationId}`, "BlockchainMemberOperationResults_Get"],
  ["POST", `${L}/checkNameAvailability`, "Locations_CheckNameAvailability"],
  ["POST", `${L}/listConsortiums`, "Locations_ListConsortiums"],
  ["GET", `${S}${P}/skus`, "Skus_List"],
  ["GET", `${S}/resourceGroups/{resourceGroupName}${P}/blockchainMembers`, "BlockchainMembers_List"],
  ["DELETE", M, "BlockchainMembers_Delete"],
  ["GET", M, "BlockchainMembers_Get"],
  ["PATCH", M, "BlockchainMembers_Update"],
  ["PUT", M, "BlockchainMembers_Create"],
  ["GET", `${M}/consortiumMembers`, "BlockchainMembers_ListConsortiumMembers"],
  ["POST", `${M}/listApiKeys`, "BlockchainMembers_ListApiKeys"],
  ["POST", `${M}/regenerateApiKeys`, "BlockchainMembers_ListRegenerateApiKeys"],
  ["GET", `${M}/transactionNodes`, "TransactionNodes_List"],
  ["DELETE", N, "TransactionNodes_Delete"],
  ["GET", N, "TransactionNodes_Get"],
  ["PATCH", N, "TransactionNodes_Update"],
  ["PUT", N, "TransactionNodes_Create"],
  ["POST", `${N}/listApiKeys`, "TransactionNodes_ListApiKeys"],
  ["POST", `${N}/regenerateApiKeys`, "TransactionNodes_ListRegenerateApiKeys"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Blockchain Service management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const members = await client.blockchainMembersList(subscriptionId, "mygroup");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly refreshAccessToken: (() => Promise<string>) | undefined;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.refreshAccessToken = options.refreshAccessToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const [key, value] of Object.entries(this.headers)) {
      assertHeaderName(key);
      sanitizeHeaderValue(value, key);
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects non-HTTP protocols, dot-segment traversal, and any path that would
   * resolve onto a different origin (SSRF), then validates query parameters.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${assertEndpointPath(path.startsWith("/") ? path : `/${path}`)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of assertQuery(query ?? {})) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /**
   * Fill a path template with validated, percent-encoded segments.
   *
   * Placeholder names come from the template itself, so a caller can never
   * mislabel a parameter, and every value passes `assertPathSegment`.
   */
  private async call<T>(
    method: string,
    template: string,
    values: readonly string[],
    options: RequestOptions = {},
    body?: unknown
  ): Promise<T> {
    let index = 0;
    const path = template.replace(/\{(\w+)\}/g, (_match, name: string) =>
      assertPathSegment(values[index++] ?? "", name)
    );
    return this.request<T>(method, path, body, options.signal);
  }

  /** `GET /providers/Microsoft.Blockchain/operations` */
  operationsList(options: RequestOptions = {}): Promise<PagedCollection<ResourceProviderOperation>> {
    return this.call("GET", `${P}/operations`, [], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/blockchainMembers` */
  blockchainMembersListAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<BlockchainMember>> {
    return this.call("GET", `${S}${P}/blockchainMembers`, [subscriptionId], options);
  }

  /** `GET .../locations/{locationName}/blockchainMemberOperationResults/{operationId}` */
  blockchainMemberOperationResultsGet(
    subscriptionId: string,
    locationName: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<OperationResult | undefined> {
    return this.call(
      "GET",
      `${L}/blockchainMemberOperationResults/{operationId}`,
      [subscriptionId, locationName, operationId],
      options
    );
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` */
  locationsCheckNameAvailability(
    subscriptionId: string,
    locationName: string,
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    return this.call("POST", `${L}/checkNameAvailability`, [subscriptionId, locationName], options, body);
  }

  /** `POST .../locations/{locationName}/listConsortiums` */
  locationsListConsortiums(
    subscriptionId: string,
    locationName: string,
    options: RequestOptions = {}
  ): Promise<{ value?: Consortium[] }> {
    return this.call("POST", `${L}/listConsortiums`, [subscriptionId, locationName], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/skus` */
  skusList(subscriptionId: string, options: RequestOptions = {}): Promise<{ value?: ResourceTypeSku[] }> {
    return this.call("GET", `${S}${P}/skus`, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers` */
  blockchainMembersList(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<BlockchainMember>> {
    return this.call(
      "GET",
      `${S}/resourceGroups/{resourceGroupName}${P}/blockchainMembers`,
      [subscriptionId, resourceGroupName],
      options
    );
  }

  /** `DELETE .../blockchainMembers/{blockchainMemberName}` */
  blockchainMembersDelete(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("DELETE", M, [subscriptionId, resourceGroupName, blockchainMemberName], options);
  }

  /** `GET .../blockchainMembers/{blockchainMemberName}` */
  blockchainMembersGet(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<BlockchainMember> {
    return this.call("GET", M, [subscriptionId, resourceGroupName, blockchainMemberName], options);
  }

  /** `PATCH .../blockchainMembers/{blockchainMemberName}` */
  blockchainMembersUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    body: BlockchainMemberUpdate,
    options: RequestOptions = {}
  ): Promise<BlockchainMember> {
    return this.call("PATCH", M, [subscriptionId, resourceGroupName, blockchainMemberName], options, body);
  }

  /** `PUT .../blockchainMembers/{blockchainMemberName}` */
  blockchainMembersCreate(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    body: BlockchainMember,
    options: RequestOptions = {}
  ): Promise<BlockchainMember> {
    return this.call("PUT", M, [subscriptionId, resourceGroupName, blockchainMemberName], options, body);
  }

  /** `GET .../blockchainMembers/{blockchainMemberName}/consortiumMembers` */
  blockchainMembersListConsortiumMembers(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<ConsortiumMember>> {
    return this.call("GET", `${M}/consortiumMembers`, [subscriptionId, resourceGroupName, blockchainMemberName], options);
  }

  /** `POST .../blockchainMembers/{blockchainMemberName}/listApiKeys` */
  blockchainMembersListApiKeys(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<ApiKeyCollection> {
    return this.call("POST", `${M}/listApiKeys`, [subscriptionId, resourceGroupName, blockchainMemberName], options);
  }

  /** `POST .../blockchainMembers/{blockchainMemberName}/regenerateApiKeys` */
  blockchainMembersRegenerateApiKeys(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    body: ApiKey,
    options: RequestOptions = {}
  ): Promise<ApiKeyCollection> {
    return this.call(
      "POST",
      `${M}/regenerateApiKeys`,
      [subscriptionId, resourceGroupName, blockchainMemberName],
      options,
      body
    );
  }

  /** `GET .../blockchainMembers/{blockchainMemberName}/transactionNodes` */
  transactionNodesList(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<TransactionNode>> {
    return this.call("GET", `${M}/transactionNodes`, [subscriptionId, resourceGroupName, blockchainMemberName], options);
  }

  /** `DELETE .../transactionNodes/{transactionNodeName}` */
  transactionNodesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "DELETE",
      N,
      [subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName],
      options
    );
  }

  /** `GET .../transactionNodes/{transactionNodeName}` */
  transactionNodesGet(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    options: RequestOptions = {}
  ): Promise<TransactionNode> {
    return this.call("GET", N, [subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName], options);
  }

  /** `PATCH .../transactionNodes/{transactionNodeName}` */
  transactionNodesUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    body: TransactionNodeUpdate,
    options: RequestOptions = {}
  ): Promise<TransactionNode> {
    return this.call(
      "PATCH",
      N,
      [subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName],
      options,
      body
    );
  }

  /** `PUT .../transactionNodes/{transactionNodeName}` */
  transactionNodesCreate(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    body: TransactionNode,
    options: RequestOptions = {}
  ): Promise<TransactionNode> {
    return this.call(
      "PUT",
      N,
      [subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName],
      options,
      body
    );
  }

  /** `POST .../transactionNodes/{transactionNodeName}/listApiKeys` */
  transactionNodesListApiKeys(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    options: RequestOptions = {}
  ): Promise<ApiKeyCollection> {
    return this.call(
      "POST",
      `${N}/listApiKeys`,
      [subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName],
      options
    );
  }

  /** `POST .../transactionNodes/{transactionNodeName}/regenerateApiKeys` */
  transactionNodesRegenerateApiKeys(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    body: ApiKey,
    options: RequestOptions = {}
  ): Promise<ApiKeyCollection> {
    return this.call(
      "POST",
      `${N}/regenerateApiKeys`,
      [subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName],
      options,
      body
    );
  }

  /** Redact every secret the client knows about from an outgoing message. */
  private redact(message: string): string {
    const secrets: string[] = [];
    if (this.accessToken !== undefined) {
      secrets.push(this.accessToken);
    }
    for (const [key, value] of Object.entries(this.headers)) {
      if (/authorization|token|key|secret|password/i.test(key)) {
        secrets.push(value.replace(/^Bearer\s+/i, ""));
      }
    }
    return redactSecrets(message, secrets);
  }

  /** Single-flight refresh: concurrent 401s share exactly one refresh call. */
  private refresh(): Promise<string> {
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const refreshAccessToken = this.refreshAccessToken;
    if (refreshAccessToken === undefined) {
      return Promise.reject(new Error("Unauthorized"));
    }
    this.refreshInFlight = refreshAccessToken()
      .then((token) => {
        sanitizeHeaderValue(token, "Authorization");
        this.accessToken = token;
        return token;
      })
      .finally(() => {
        this.refreshInFlight = null;
      });
    return this.refreshInFlight;
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    callerSignal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    const label = `${method} ${path}`;
    let refreshed = false;

    if (callerSignal?.aborted) {
      throw new Error(this.redact(`Request aborted: ${label}`));
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value, key));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken, "Authorization")}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && this.refreshAccessToken !== undefined) {
          refreshed = true;
          try {
            await this.refresh();
          } catch {
            throw new ApiError(this.redact(`HTTP 401 for ${label}`), 401, parsed);
          }
          continue;
        }
        if ([429, 502, 503, 504].includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await delay(
            retryAfter > 0 && Number.isFinite(retryAfter)
              ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${label}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        // A caller-issued abort is terminal: retrying it would ignore the caller.
        if (callerSignal?.aborted || attempt >= this.maxRetries) {
          throw new Error(
            this.redact(error instanceof Error ? error.message : `Request aborted: ${label}`)
          );
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
