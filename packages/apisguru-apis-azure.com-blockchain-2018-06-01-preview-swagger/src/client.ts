/**
 * Zero-dependency TypeScript SDK for the Azure Blockchain Service management API
 * (`apisguru-apis-azure.com-blockchain-2018-06-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Blockchain/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/blockchainMembers",
    operationId: "BlockchainMembers_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/blockchainMemberOperationResults/{operationId}",
    operationId: "BlockchainMemberOperationResults_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/checkNameAvailability",
    operationId: "Locations_CheckNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/listConsortiums",
    operationId: "Locations_ListConsortiums",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/skus",
    operationId: "Skus_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers",
    operationId: "BlockchainMembers_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}",
    operationId: "BlockchainMembers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}",
    operationId: "BlockchainMembers_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}",
    operationId: "BlockchainMembers_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}",
    operationId: "BlockchainMembers_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/consortiumMembers",
    operationId: "BlockchainMembers_ListConsortiumMembers",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/listApiKeys",
    operationId: "BlockchainMembers_ListApiKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/regenerateApiKeys",
    operationId: "BlockchainMembers_ListRegenerateApiKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes",
    operationId: "TransactionNodes_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}",
    operationId: "TransactionNodes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}",
    operationId: "TransactionNodes_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}",
    operationId: "TransactionNodes_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}",
    operationId: "TransactionNodes_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/listApiKeys",
    operationId: "TransactionNodes_ListApiKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/regenerateApiKeys",
    operationId: "TransactionNodes_ListRegenerateApiKeys",
  },
];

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
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Management API version, defaults to `2018-06-01-preview`. */
  apiVersion?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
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

interface RequestInit2 {
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Blockchain/operations` */
  async operationsList(options: RequestOptions = {}): Promise<PagedCollection<ResourceProviderOperation>> {
    return this.request("GET", "/providers/Microsoft.Blockchain/operations", { options });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/blockchainMembers` */
  async blockchainMembersListAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<BlockchainMember>> {
    const path = `/subscriptions/${pathSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.Blockchain/blockchainMembers`;
    return this.request("GET", path, { options });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/blockchainMemberOperationResults/{operationId}` */
  async blockchainMemberOperationResultsGet(
    subscriptionId: string,
    locationName: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<OperationResult | undefined> {
    const path = `/subscriptions/${pathSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.Blockchain/locations/${pathSegment(locationName, "locationName")}/blockchainMemberOperationResults/${pathSegment(operationId, "operationId")}`;
    return this.request("GET", path, { options });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/checkNameAvailability` */
  async locationsCheckNameAvailability(
    subscriptionId: string,
    locationName: string,
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    const path = `/subscriptions/${pathSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.Blockchain/locations/${pathSegment(locationName, "locationName")}/checkNameAvailability`;
    return this.request("POST", path, { body, options });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/locations/{locationName}/listConsortiums` */
  async locationsListConsortiums(
    subscriptionId: string,
    locationName: string,
    options: RequestOptions = {}
  ): Promise<{ value?: Consortium[] }> {
    const path = `/subscriptions/${pathSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.Blockchain/locations/${pathSegment(locationName, "locationName")}/listConsortiums`;
    return this.request("POST", path, { options });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Blockchain/skus` */
  async skusList(subscriptionId: string, options: RequestOptions = {}): Promise<{ value?: ResourceTypeSku[] }> {
    const path = `/subscriptions/${pathSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.Blockchain/skus`;
    return this.request("GET", path, { options });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers` */
  async blockchainMembersList(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<BlockchainMember>> {
    const path = `/subscriptions/${pathSegment(subscriptionId, "subscriptionId")}/resourceGroups/${pathSegment(resourceGroupName, "resourceGroupName")}/providers/Microsoft.Blockchain/blockchainMembers`;
    return this.request("GET", path, { options });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}` */
  async blockchainMembersDelete(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.memberPath(subscriptionId, resourceGroupName, blockchainMemberName);
    await this.request("DELETE", path, { options });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}` */
  async blockchainMembersGet(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<BlockchainMember> {
    return this.request("GET", this.memberPath(subscriptionId, resourceGroupName, blockchainMemberName), { options });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}` */
  async blockchainMembersUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    body: BlockchainMemberUpdate,
    options: RequestOptions = {}
  ): Promise<BlockchainMember> {
    return this.request("PATCH", this.memberPath(subscriptionId, resourceGroupName, blockchainMemberName), {
      body,
      options,
    });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}` */
  async blockchainMembersCreate(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    body: BlockchainMember,
    options: RequestOptions = {}
  ): Promise<BlockchainMember> {
    return this.request("PUT", this.memberPath(subscriptionId, resourceGroupName, blockchainMemberName), {
      body,
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/consortiumMembers` */
  async blockchainMembersListConsortiumMembers(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<ConsortiumMember>> {
    const path = `${this.memberPath(subscriptionId, resourceGroupName, blockchainMemberName)}/consortiumMembers`;
    return this.request("GET", path, { options });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/listApiKeys` */
  async blockchainMembersListApiKeys(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<ApiKeyCollection> {
    const path = `${this.memberPath(subscriptionId, resourceGroupName, blockchainMemberName)}/listApiKeys`;
    return this.request("POST", path, { options });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/regenerateApiKeys` */
  async blockchainMembersRegenerateApiKeys(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    body: ApiKey,
    options: RequestOptions = {}
  ): Promise<ApiKeyCollection> {
    const path = `${this.memberPath(subscriptionId, resourceGroupName, blockchainMemberName)}/regenerateApiKeys`;
    return this.request("POST", path, { body, options });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes` */
  async transactionNodesList(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    options: RequestOptions = {}
  ): Promise<PagedCollection<TransactionNode>> {
    const path = `${this.memberPath(subscriptionId, resourceGroupName, blockchainMemberName)}/transactionNodes`;
    return this.request("GET", path, { options });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}` */
  async transactionNodesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.nodePath(subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName);
    await this.request("DELETE", path, { options });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}` */
  async transactionNodesGet(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    options: RequestOptions = {}
  ): Promise<TransactionNode> {
    const path = this.nodePath(subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName);
    return this.request("GET", path, { options });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}` */
  async transactionNodesUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    body: TransactionNodeUpdate,
    options: RequestOptions = {}
  ): Promise<TransactionNode> {
    const path = this.nodePath(subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName);
    return this.request("PATCH", path, { body, options });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}` */
  async transactionNodesCreate(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    body: TransactionNode,
    options: RequestOptions = {}
  ): Promise<TransactionNode> {
    const path = this.nodePath(subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName);
    return this.request("PUT", path, { body, options });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/listApiKeys` */
  async transactionNodesListApiKeys(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    options: RequestOptions = {}
  ): Promise<ApiKeyCollection> {
    const path = `${this.nodePath(subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName)}/listApiKeys`;
    return this.request("POST", path, { options });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Blockchain/blockchainMembers/{blockchainMemberName}/transactionNodes/{transactionNodeName}/regenerateApiKeys` */
  async transactionNodesRegenerateApiKeys(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string,
    body: ApiKey,
    options: RequestOptions = {}
  ): Promise<ApiKeyCollection> {
    const path = `${this.nodePath(subscriptionId, resourceGroupName, blockchainMemberName, transactionNodeName)}/regenerateApiKeys`;
    return this.request("POST", path, { body, options });
  }

  private memberPath(subscriptionId: string, resourceGroupName: string, blockchainMemberName: string): string {
    return `/subscriptions/${pathSegment(subscriptionId, "subscriptionId")}/resourceGroups/${pathSegment(resourceGroupName, "resourceGroupName")}/providers/Microsoft.Blockchain/blockchainMembers/${pathSegment(blockchainMemberName, "blockchainMemberName")}`;
  }

  private nodePath(
    subscriptionId: string,
    resourceGroupName: string,
    blockchainMemberName: string,
    transactionNodeName: string
  ): string {
    return `${this.memberPath(subscriptionId, resourceGroupName, blockchainMemberName)}/transactionNodes/${pathSegment(transactionNodeName, "transactionNodeName")}`;
  }

  private async request<T>(method: string, path: string, init: RequestInit2 = {}): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const options = init.options ?? {};
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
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
