/**
 * Zero-dependency TypeScript SDK for the Walmart Marketplace Inventory Management API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController, FormData, Blob.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface SupplyQuantity {
  amount: number;
  unit: "EACH";
}

export interface InventoryError {
  code: string;
  category?: "APPLICATION" | "SYSTEM" | "REQUEST" | "DATA";
  description?: string;
  field?: string;
  info?: string;
  severity?: "INFO" | "WARN" | "ERROR";
}

export interface InventoryNode {
  shipNode?: string;
  inputQty?: SupplyQuantity;
  reservedQty?: SupplyQuantity;
  availToSellQty?: SupplyQuantity;
  status?: string;
  errors?: InventoryError[];
}

export interface InventoryItem {
  sku?: string;
  quantity?: SupplyQuantity;
}

export interface Inventory {
  sku: string;
  quantity: SupplyQuantity;
}

export interface MultiNodeInventory {
  sku?: string;
  nodes?: InventoryNode[];
}

export interface InventoryMeta {
  nextCursor?: string;
  totalCount?: number;
}

export interface MultiNodeInventoryList {
  elements?: { inventories?: MultiNodeInventory[] };
  meta?: InventoryMeta;
}

export interface MultiNodeInventoryUpdateRequest {
  inventories: { nodes: Array<{ shipNode: string; inputQty: SupplyQuantity }> };
}

export interface MultiNodeInventoryUpdateResponse {
  sku?: string;
  nodes?: InventoryNode[];
}

export interface WfsShipNode {
  availToSellQty?: number;
  modifiedDate?: string;
  onHandQty?: number;
  shipNodeType?: string;
}

export interface WfsInventoryItem {
  sku?: string;
  shipNodes?: WfsShipNode[];
}

export interface WfsInventoryResponse {
  headers?: { limit?: number; offset?: number; totalCount?: number };
  payload?: { inventory?: WfsInventoryItem[] };
}

export interface FeedAcknowledgement {
  feedId?: string;
  errors?: Record<string, unknown>;
  additionalAttributes?: Record<string, unknown>;
}

export interface WalmartRequestHeaders {
  accessToken: string;
  correlationId: string;
  svcName: string;
  channelType?: string;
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
}

export interface GetWfsInventoryParams extends WalmartRequestHeaders {
  sku?: string;
  fromModifiedDate?: string;
  toModifiedDate?: string;
  limit?: string;
  offset?: string;
}

export interface ListInventoriesParams extends WalmartRequestHeaders {
  limit?: string;
  nextCursor?: string;
}

export interface SkuParams extends WalmartRequestHeaders {
  sku: string;
  shipNode?: string;
}

export interface UpdateMultiNodeInventoryParams extends WalmartRequestHeaders {
  sku: string;
  body: MultiNodeInventoryUpdateRequest;
}

export interface UpdateItemInventoryParams extends WalmartRequestHeaders {
  sku: string;
  shipNode?: string;
  body: Inventory | string;
}

export interface UpdateBulkInventoryParams extends WalmartRequestHeaders {
  feedType: "inventory" | "MP_INVENTORY";
  shipNode?: string;
  file: Blob;
  fileName?: string;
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
  { method: "POST", path: "/v3/feeds", operationId: "updateBulkInventory" },
  { method: "GET", path: "/v3/fulfillment/inventory", operationId: "getWFSInventory" },
  { method: "GET", path: "/v3/inventories", operationId: "getMultiNodeInventoryForAllSkuAndAllShipNodes" },
  { method: "GET", path: "/v3/inventories/{sku}", operationId: "getMultiNodeInventoryForSkuAndAllShipnodes" },
  { method: "PUT", path: "/v3/inventories/{sku}", operationId: "updateMultiNodeInventory" },
  { method: "GET", path: "/v3/inventory", operationId: "getInventory" },
  { method: "PUT", path: "/v3/inventory", operationId: "updateInventoryForAnItem" },
];

const DEFAULT_BASE_URL = "https://marketplace.walmartapis.com";

function safeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = safeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function required(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return value;
}

interface RequestParts {
  method: string;
  path: string;
  query?: Record<string, string | undefined>;
  headers: WalmartRequestHeaders;
  body?: BodyInit;
  contentType?: string;
  accept?: string;
}

export class InventoryClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private requestCount = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Number of HTTP requests issued so far, including retries. */
  get requests(): number {
    return this.requestCount;
  }

  private async send<T>(parts: RequestParts): Promise<T> {
    const url = buildUrl(this.baseUrl, parts.path, parts.query ?? {});
    const auth = parts.headers;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, headerValue(value));
      }
      headers.set("WM_SEC.ACCESS_TOKEN", headerValue(required(auth.accessToken, "accessToken")));
      headers.set("WM_QOS.CORRELATION_ID", headerValue(required(auth.correlationId, "correlationId")));
      headers.set("WM_SVC.NAME", headerValue(required(auth.svcName, "svcName")));
      headers.set("Accept", parts.accept ?? "application/json");
      if (auth.channelType) {
        headers.set("WM_CONSUMER.CHANNEL.TYPE", headerValue(auth.channelType));
      }
      if (parts.contentType) {
        headers.set("Content-Type", parts.contentType);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      this.requestCount++;
      try {
        const response = await this.fetchFn(url, {
          method: parts.method,
          headers,
          body: parts.body,
          signal: controller.signal,
        });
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
            retryAfter > 0 ? Math.min(retryAfter * 1000, 5000) : this.baseDelayMs * 2 ** attempt;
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
          await delay(this.baseDelayMs * 2 ** attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** POST /v3/feeds — bulk item inventory update feed upload. */
  async updateBulkInventory(params: UpdateBulkInventoryParams): Promise<FeedAcknowledgement> {
    const form = new FormData();
    form.append("file", params.file, params.fileName ?? "inventory.xml");
    return this.send<FeedAcknowledgement>({
      method: "POST",
      path: "/v3/feeds",
      query: { feedType: params.feedType, shipNode: params.shipNode },
      headers: params,
      body: form,
    });
  }

  /** GET /v3/fulfillment/inventory — WFS inventory. */
  async getWfsInventory(params: GetWfsInventoryParams): Promise<WfsInventoryResponse> {
    return this.send<WfsInventoryResponse>({
      method: "GET",
      path: "/v3/fulfillment/inventory",
      query: {
        sku: params.sku,
        fromModifiedDate: params.fromModifiedDate,
        toModifiedDate: params.toModifiedDate,
        limit: params.limit,
        offset: params.offset,
      },
      headers: params,
    });
  }

  /** GET /v3/inventories — multi-node inventory for all SKUs and ship nodes. */
  async getMultiNodeInventoryForAllSkuAndAllShipNodes(
    params: ListInventoriesParams,
  ): Promise<MultiNodeInventoryList> {
    return this.send<MultiNodeInventoryList>({
      method: "GET",
      path: "/v3/inventories",
      query: { limit: params.limit, nextCursor: params.nextCursor },
      headers: params,
    });
  }

  /** GET /v3/inventories/{sku} — single item inventory by ship node. */
  async getMultiNodeInventoryForSkuAndAllShipnodes(params: SkuParams): Promise<MultiNodeInventory> {
    return this.send<MultiNodeInventory>({
      method: "GET",
      path: `/v3/inventories/${encodeURIComponent(required(params.sku, "sku"))}`,
      query: { shipNode: params.shipNode },
      headers: params,
    });
  }

  /** PUT /v3/inventories/{sku} — update item inventory per ship node. */
  async updateMultiNodeInventory(
    params: UpdateMultiNodeInventoryParams,
  ): Promise<MultiNodeInventoryUpdateResponse> {
    return this.send<MultiNodeInventoryUpdateResponse>({
      method: "PUT",
      path: `/v3/inventories/${encodeURIComponent(required(params.sku, "sku"))}`,
      headers: params,
      body: JSON.stringify(params.body),
      contentType: "application/json",
    });
  }

  /** GET /v3/inventory — inventory for a given item. */
  async getInventory(params: SkuParams): Promise<InventoryItem> {
    return this.send<InventoryItem>({
      method: "GET",
      path: "/v3/inventory",
      query: { sku: required(params.sku, "sku"), shipNode: params.shipNode },
      headers: params,
    });
  }

  /** PUT /v3/inventory — update inventory for a given item (JSON or XML body). */
  async updateInventoryForAnItem(params: UpdateItemInventoryParams): Promise<InventoryItem> {
    const isXml = typeof params.body === "string";
    const body: string = isXml ? String(params.body) : JSON.stringify(params.body);
    const contentType = isXml ? "application/xml" : "application/json";
    return this.send<InventoryItem>({
      method: "PUT",
      path: "/v3/inventory",
      query: { sku: required(params.sku, "sku"), shipNode: params.shipNode },
      headers: params,
      body,
      contentType,
      accept: contentType,
    });
  }
}

export function createClient(options: ClientOptions = {}): InventoryClient {
  return new InventoryClient(options);
}
