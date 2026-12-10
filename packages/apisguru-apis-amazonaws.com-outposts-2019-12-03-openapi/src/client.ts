/**
 * Zero-dependency TypeScript SDK for the Amazon Web Services Outposts API,
 * version 2019-12-03.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters, header
 * parameters and optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-outposts-2019-12-03-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link OutpostsClient}. */
export interface OutpostsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class OutpostsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OutpostsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://outposts.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** The region placeholder of the documented endpoint templates. */
export type Region = string;
/** Tags applied to a resource. */
export type TagMap = Record<string, string>;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Opaque pagination token. */
export type Token = string;
/** Identifier of an Outpost, either `op-...` or its ARN. */
export type OutpostId = string;
/** Identifier of a site, either `os-...` or its ARN. */
export type SiteId = string;
/** Identifier of an order, matching `oo-[a-f0-9]{17}`. */
export type OrderId = string;
/** Identifier of a catalog item, matching `OR-[A-Z0-9]{7}`. */
export type SkuCode = string;
/** Payment option for an order. */
export type PaymentOption = "ALL_UPFRONT" | "NO_UPFRONT" | "PARTIAL_UPFRONT";
/** Payment term for an order. */
export type PaymentTerm = "THREE_YEARS" | "ONE_YEAR";
/** Hardware type of an Outpost. */
export type SupportedHardwareType = "RACK" | "SERVER";
/** Type of a site address. */
export type AddressType = "SHIPPING_ADDRESS" | "OPERATING_ADDRESS";

/** Postal address of a site. */
export interface Address {
  ContactName?: string;
  ContactPhoneNumber?: string;
  AddressLine1: string;
  AddressLine2?: string;
  AddressLine3?: string;
  City: string;
  StateOrRegion: string;
  DistrictOrCounty?: string;
  PostalCode: string;
  CountryCode: string;
  Municipality?: string;
}

/** One line item of an order request. */
export interface LineItemRequest {
  CatalogItemId?: SkuCode;
  Quantity?: number;
}

/** Information about an Outpost. */
export interface Outpost {
  OutpostId?: OutpostId;
  OwnerId?: string;
  OutpostArn?: string;
  SiteId?: SiteId;
  Name?: string;
  Description?: string;
  LifeCycleStatus?: string;
  AvailabilityZone?: string;
  AvailabilityZoneId?: string;
  Tags?: TagMap;
  SiteArn?: string;
  SupportedHardwareType?: SupportedHardwareType;
}

/** Information about a site. */
export interface Site {
  SiteId?: SiteId;
  AccountId?: string;
  Name?: string;
  Description?: string;
  Tags?: TagMap;
  SiteArn?: string;
  Notes?: string;
  OperatingAddressCountryCode?: string;
  OperatingAddressStateOrRegion?: string;
  OperatingAddressCity?: string;
  RackPhysicalProperties?: JsonObject;
}

/** Information about an order. */
export interface Order {
  OutpostId?: string;
  OrderId?: OrderId;
  Status?: string;
  LineItems?: JsonObject[];
  PaymentOption?: PaymentOption;
  OrderSubmissionDate?: Timestamp;
  OrderFulfilledDate?: Timestamp;
  PaymentTerm?: PaymentTerm;
  OrderType?: string;
}

/** Body of the CreateOrder operation. */
export interface CreateOrderRequest {
  OutpostIdentifier: string;
  LineItems: LineItemRequest[];
  PaymentOption: PaymentOption;
  PaymentTerm?: PaymentTerm;
}

/** Body of the CreateOutpost operation. */
export interface CreateOutpostRequest {
  Name: string;
  Description?: string;
  SiteId: SiteId;
  AvailabilityZone?: string;
  AvailabilityZoneId?: string;
  Tags?: TagMap;
  SupportedHardwareType?: SupportedHardwareType;
}

/** Body of the CreateSite operation. */
export interface CreateSiteRequest {
  Name: string;
  Description?: string;
  Notes?: string;
  Tags?: TagMap;
  OperatingAddress?: Address;
  ShippingAddress?: Address;
  RackPhysicalProperties?: JsonObject;
}

/** Body of the StartConnection operation. */
export interface StartConnectionRequest {
  DeviceSerialNumber: string;
  AssetId: string;
  ClientPublicKey: string;
  NetworkInterfaceDeviceIndex: number;
}

/** Response of the CreateOrder operation. */
export interface CreateOrderResponse {
  Order?: Order;
}

/** Response of the CreateOutpost operation. */
export interface CreateOutpostResponse {
  Outpost?: Outpost;
}

/** Response of the CreateSite operation. */
export interface CreateSiteResponse {
  Site?: Site;
}

/** Response of the GetOutpost operation. */
export interface GetOutpostResponse {
  Outpost?: Outpost;
}

/** Response of the GetSite operation. */
export interface GetSiteResponse {
  Site?: Site;
}

/** Response of the UpdateOutpost operation. */
export interface UpdateOutpostResponse {
  Outpost?: Outpost;
}

/** Response of the UpdateSite operation. */
export interface UpdateSiteResponse {
  Site?: Site;
}

/** Response of the ListOutposts operation. */
export interface ListOutpostsResponse {
  Outposts?: Outpost[];
  NextToken?: Token;
}

/** Response of the ListSites operation. */
export interface ListSitesResponse {
  Sites?: Site[];
  NextToken?: Token;
}

/** Pagination parameters shared by the list operations. */
export interface PaginationParams {
  NextToken?: Token;
  MaxResults?: number;
}

/** Parameters of the ListOutposts operation. */
export interface ListOutpostsParams extends PaginationParams {
  LifeCycleStatusFilter?: string[];
  AvailabilityZoneFilter?: string[];
  AvailabilityZoneIdFilter?: string[];
}

/** Parameters of the ListSites operation. */
export interface ListSitesParams extends PaginationParams {
  OperatingAddressCountryCodeFilter?: string[];
  OperatingAddressStateOrRegionFilter?: string[];
  OperatingAddressCityFilter?: string[];
}

/** Parameters of the ListAssets operation. */
export interface ListAssetsParams extends PaginationParams {
  HostIdFilter?: string[];
  StatusFilter?: ("ACTIVE" | "RETIRING" | "ISOLATED")[];
}

/** Parameters of the ListCatalogItems operation. */
export interface ListCatalogItemsParams extends PaginationParams {
  ItemClassFilter?: SupportedHardwareType[];
  SupportedStorageFilter?: ("EBS" | "S3")[];
  EC2FamilyFilter?: string[];
}

/** Parameters of the ListOrders operation. */
export interface ListOrdersParams extends PaginationParams {
  OutpostIdentifierFilter?: OutpostId;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/orders/{OrderId}/cancel", operationId: "CancelOrder" },
  { method: "POST", path: "/orders", operationId: "CreateOrder" },
  { method: "POST", path: "/outposts", operationId: "CreateOutpost" },
  { method: "GET", path: "/outposts", operationId: "ListOutposts" },
  { method: "POST", path: "/sites", operationId: "CreateSite" },
  { method: "GET", path: "/sites", operationId: "ListSites" },
  { method: "DELETE", path: "/outposts/{OutpostId}", operationId: "DeleteOutpost" },
  { method: "GET", path: "/outposts/{OutpostId}", operationId: "GetOutpost" },
  { method: "PATCH", path: "/outposts/{OutpostId}", operationId: "UpdateOutpost" },
  { method: "DELETE", path: "/sites/{SiteId}", operationId: "DeleteSite" },
  { method: "GET", path: "/sites/{SiteId}", operationId: "GetSite" },
  { method: "PATCH", path: "/sites/{SiteId}", operationId: "UpdateSite" },
  { method: "GET", path: "/catalog/item/{CatalogItemId}", operationId: "GetCatalogItem" },
  { method: "GET", path: "/connections/{ConnectionId}", operationId: "GetConnection" },
  { method: "GET", path: "/orders/{OrderId}", operationId: "GetOrder" },
  { method: "GET", path: "/outposts/{OutpostId}/instanceTypes", operationId: "GetOutpostInstanceTypes" },
  { method: "GET", path: "/sites/{SiteId}/address#AddressType", operationId: "GetSiteAddress" },
  { method: "GET", path: "/outposts/{OutpostId}/assets", operationId: "ListAssets" },
  { method: "GET", path: "/catalog/items", operationId: "ListCatalogItems" },
  { method: "GET", path: "/list-orders", operationId: "ListOrders" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/connections", operationId: "StartConnection" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "PUT", path: "/sites/{SiteId}/address", operationId: "UpdateSiteAddress" },
  {
    method: "PATCH",
    path: "/sites/{SiteId}/rackPhysicalProperties",
    operationId: "UpdateSiteRackPhysicalProperties",
  },
];

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon Web Services Outposts API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class OutpostsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: OutpostsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://outposts.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error(`Invalid CRLF sequence in header ${key}`);
          }
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new OutpostsApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof OutpostsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Cancels the specified order for an Outpost. */
  cancelOrder(input: { OrderId: OrderId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "CancelOrder", "/orders/{OrderId}/cancel", {
      pathParams: { OrderId: input.OrderId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates an order for an Outpost. */
  createOrder(input: CreateOrderRequest, options?: RequestOptions): Promise<CreateOrderResponse> {
    return this.request<CreateOrderResponse>("POST", "CreateOrder", "/orders", {
      body: input,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates an Outpost. */
  createOutpost(input: CreateOutpostRequest, options?: RequestOptions): Promise<CreateOutpostResponse> {
    return this.request<CreateOutpostResponse>("POST", "CreateOutpost", "/outposts", {
      body: input,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the Outposts for your account, optionally filtered. */
  listOutposts(input: ListOutpostsParams = {}, options?: RequestOptions): Promise<ListOutpostsResponse> {
    return this.request<ListOutpostsResponse>("GET", "ListOutposts", "/outposts", {
      query: { ...input },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a site for an Outpost. */
  createSite(input: CreateSiteRequest, options?: RequestOptions): Promise<CreateSiteResponse> {
    return this.request<CreateSiteResponse>("POST", "CreateSite", "/sites", {
      body: input,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the Outpost sites for your account, optionally filtered. */
  listSites(input: ListSitesParams = {}, options?: RequestOptions): Promise<ListSitesResponse> {
    return this.request<ListSitesResponse>("GET", "ListSites", "/sites", {
      query: { ...input },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes the specified Outpost. */
  deleteOutpost(input: { OutpostId: OutpostId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "DeleteOutpost", "/outposts/{OutpostId}", {
      pathParams: { OutpostId: input.OutpostId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets information about the specified Outpost. */
  getOutpost(input: { OutpostId: OutpostId }, options?: RequestOptions): Promise<GetOutpostResponse> {
    return this.request<GetOutpostResponse>("GET", "GetOutpost", "/outposts/{OutpostId}", {
      pathParams: { OutpostId: input.OutpostId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates an Outpost. */
  updateOutpost(
    input: {
      OutpostId: OutpostId;
      Name?: string;
      Description?: string;
      SupportedHardwareType?: SupportedHardwareType;
    },
    options?: RequestOptions
  ): Promise<UpdateOutpostResponse> {
    const { OutpostId, ...body } = input;
    return this.request<UpdateOutpostResponse>("PATCH", "UpdateOutpost", "/outposts/{OutpostId}", {
      pathParams: { OutpostId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes the specified site. */
  deleteSite(input: { SiteId: SiteId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "DeleteSite", "/sites/{SiteId}", {
      pathParams: { SiteId: input.SiteId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets information about the specified site. */
  getSite(input: { SiteId: SiteId }, options?: RequestOptions): Promise<GetSiteResponse> {
    return this.request<GetSiteResponse>("GET", "GetSite", "/sites/{SiteId}", {
      pathParams: { SiteId: input.SiteId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates the specified site. */
  updateSite(
    input: { SiteId: SiteId; Name?: string; Description?: string; Notes?: string },
    options?: RequestOptions
  ): Promise<UpdateSiteResponse> {
    const { SiteId, ...body } = input;
    return this.request<UpdateSiteResponse>("PATCH", "UpdateSite", "/sites/{SiteId}", {
      pathParams: { SiteId },
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets information about the specified catalog item. */
  getCatalogItem(
    input: { CatalogItemId: SkuCode },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "GetCatalogItem", "/catalog/item/{CatalogItemId}", {
      pathParams: { CatalogItemId: input.CatalogItemId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets information about the specified connection. */
  getConnection(
    input: { ConnectionId: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "GetConnection", "/connections/{ConnectionId}", {
      pathParams: { ConnectionId: input.ConnectionId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets information about the specified order. */
  getOrder(input: { OrderId: OrderId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "GetOrder", "/orders/{OrderId}", {
      pathParams: { OrderId: input.OrderId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the instance types for the specified Outpost. */
  getOutpostInstanceTypes(
    input: { OutpostId: OutpostId } & PaginationParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { OutpostId, ...query } = input;
    return this.request<JsonObject>("GET", "GetOutpostInstanceTypes", "/outposts/{OutpostId}/instanceTypes", {
      pathParams: { OutpostId },
      query,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Gets the site address of the specified site. */
  getSiteAddress(
    input: { SiteId: SiteId; AddressType: AddressType },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "GetSiteAddress", "/sites/{SiteId}/address#AddressType", {
      pathParams: { SiteId: input.SiteId },
      query: { AddressType: input.AddressType },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the hardware assets for the specified Outpost. */
  listAssets(
    input: { OutpostId: OutpostId } & ListAssetsParams,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { OutpostId, ...query } = input;
    return this.request<JsonObject>("GET", "ListAssets", "/outposts/{OutpostId}/assets", {
      pathParams: { OutpostId },
      query,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the items in the catalog. */
  listCatalogItems(
    input: ListCatalogItemsParams = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "ListCatalogItems", "/catalog/items", {
      query: { ...input },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the Outpost orders for your account. */
  listOrders(input: ListOrdersParams = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "ListOrders", "/list-orders", {
      query: { ...input },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the tags for the specified resource. */
  listTagsForResource(
    input: { ResourceArn: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "ListTagsForResource", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn: input.ResourceArn },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Adds tags to the specified resource. */
  tagResource(
    input: { ResourceArn: string; Tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "TagResource", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn: input.ResourceArn },
      body: { Tags: input.Tags },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Starts the connection required for Outpost server installation. */
  startConnection(
    input: StartConnectionRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "StartConnection", "/connections", {
      body: input,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Removes tags from the specified resource. */
  untagResource(
    input: { ResourceArn: string; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "UntagResource", "/tags/{ResourceArn}#tagKeys", {
      pathParams: { ResourceArn: input.ResourceArn },
      query: { tagKeys: input.tagKeys },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates the address of the specified site. */
  updateSiteAddress(
    input: { SiteId: SiteId; AddressType: AddressType; Address: Address },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "UpdateSiteAddress", "/sites/{SiteId}/address", {
      pathParams: { SiteId: input.SiteId },
      body: { AddressType: input.AddressType, Address: input.Address },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates the physical and logistical details for a rack at a site. */
  updateSiteRackPhysicalProperties(
    input: { SiteId: SiteId } & JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { SiteId, ...body } = input;
    return this.request<JsonObject>(
      "PATCH",
      "UpdateSiteRackPhysicalProperties",
      "/sites/{SiteId}/rackPhysicalProperties",
      {
        pathParams: { SiteId },
        body,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: OutpostsClientConfig = {}): OutpostsClient {
  return new OutpostsClient(config);
}
