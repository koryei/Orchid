/**
 * Zero-dependency TypeScript SDK for the Azure DNS Management API
 * (`apisguru-apis-azure.com-dns-2015-05-04-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { RECORD_TYPES, type RecordType } from "./record-types";

export { RECORD_TYPES, type RecordType };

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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones",
    operationId: "Zones_ListZonesInSubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones",
    operationId: "Zones_ListZonesInResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}",
    operationId: "Zones_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}",
    operationId: "Zones_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}",
    operationId: "Zones_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/recordsets",
    operationId: "RecordSets_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}",
    operationId: "RecordSets_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}",
    operationId: "RecordSets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}",
    operationId: "RecordSets_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}",
    operationId: "RecordSets_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single A record. */
export interface ARecord {
  ipv4Address?: string;
}

/** A single AAAA record. */
export interface AaaaRecord {
  ipv6Address?: string;
}

/** A single CNAME record. */
export interface CnameRecord {
  cname?: string;
}

/** A single MX record. */
export interface MxRecord {
  exchange?: string;
  preference?: number;
}

/** A single NS record. */
export interface NsRecord {
  nsdname?: string;
}

/** A single PTR record. */
export interface PtrRecord {
  ptrdname?: string;
}

/** A single SOA record. */
export interface SoaRecord {
  email?: string;
  expireTime?: number;
  host?: string;
  minimumTTL?: number;
  refreshTime?: number;
  retryTime?: number;
  serialNumber?: number;
}

/** A single SRV record. */
export interface SrvRecord {
  port?: number;
  priority?: number;
  target?: string;
  weight?: number;
}

/** A single TXT record. */
export interface TxtRecord {
  value?: readonly string[];
}

/** Fields shared by every ARM tracked resource. */
export interface TrackedResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Properties of a DNS zone. */
export interface ZoneProperties {
  maxNumberOfRecordSets?: number;
  numberOfRecordSets?: number;
}

/** A DNS zone. */
export interface Zone extends TrackedResource {
  etag?: string;
  properties?: ZoneProperties;
}

/** Response of a zone list operation. */
export interface ZoneListResult {
  nextLink?: string;
  value?: readonly Zone[];
}

/** Properties of a record set. */
export interface RecordSetProperties {
  AAAARecords?: readonly AaaaRecord[];
  ARecords?: readonly ARecord[];
  CNAMERecord?: CnameRecord;
  MXRecords?: readonly MxRecord[];
  NSRecords?: readonly NsRecord[];
  PTRRecords?: readonly PtrRecord[];
  SOARecord?: SoaRecord;
  SRVRecords?: readonly SrvRecord[];
  TTL?: number;
  TXTRecords?: readonly TxtRecord[];
}

/** A DNS record set. */
export interface RecordSet extends TrackedResource {
  etag?: string;
  properties?: RecordSetProperties;
}

/** Response of a record set list operation. */
export interface RecordSetListResult {
  nextLink?: string;
  value?: readonly RecordSet[];
}

/** Paging and filtering parameters shared by list operations. */
export interface ListParams {
  top?: string;
  filter?: string;
  apiVersion?: string;
}

/** Parameters addressing a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Parameters addressing a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing a zone. */
export interface ZoneParams extends ResourceGroupParams {
  zoneName: string;
}

/** Parameters addressing a record set. */
export interface RecordSetParams extends ZoneParams {
  recordType: RecordType;
  relativeRecordSetName: string;
}

/** Constructor options for {@link AzureDnsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization`. */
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
const DEFAULT_API_VERSION = "2015-05-04-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(
  template: string,
  values: Readonly<Record<string, string>>,
  skipEncoding: readonly string[] = []
): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return skipEncoding.includes(key) ? value : encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure DNS Management API.
 *
 * @example
 * const client = new AzureDnsClient({ accessToken });
 * const zones = await client.listZonesInResourceGroup({ subscriptionId, resourceGroupName });
 */
export class AzureDnsClient {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Lists the DNS zones within a subscription. */
  async listZonesInSubscription(
    params: SubscriptionParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ZoneListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones", {
      subscriptionId: params.subscriptionId,
    });
    return this.request<ZoneListResult>("GET", path, this.listQuery(params), undefined, options);
  }

  /** Lists the DNS zones within a resource group. */
  async listZonesInResourceGroup(
    params: ResourceGroupParams & ListParams,
    options: RequestOptions = {}
  ): Promise<ZoneListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
    );
    return this.request<ZoneListResult>("GET", path, this.listQuery(params), undefined, options);
  }

  /** Removes a DNS zone from a resource group. */
  async deleteZone(
    params: ZoneParams & { apiVersion?: string; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}",
      this.zoneValues(params)
    );
    await this.request<unknown>(
      "DELETE",
      path,
      this.versionQuery(params.apiVersion),
      undefined,
      options,
      this.conditionalHeaders(params.ifMatch, undefined)
    );
  }

  /** Gets a DNS zone. */
  async getZone(
    params: ZoneParams & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<Zone> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}",
      this.zoneValues(params)
    );
    return this.request<Zone>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** Creates or updates a DNS zone within a resource group. */
  async createOrUpdateZone(
    params: ZoneParams & {
      apiVersion?: string;
      ifMatch?: string;
      ifNoneMatch?: string;
      body: Zone;
    },
    options: RequestOptions = {}
  ): Promise<Zone> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}",
      this.zoneValues(params)
    );
    return this.request<Zone>(
      "PUT",
      path,
      this.versionQuery(params.apiVersion),
      params.body,
      options,
      this.conditionalHeaders(params.ifMatch, params.ifNoneMatch)
    );
  }

  /** Lists all RecordSets in a DNS zone. */
  async listRecordSets(
    params: ZoneParams & ListParams,
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/recordsets",
      this.zoneValues(params)
    );
    return this.request<RecordSetListResult>("GET", path, this.listQuery(params), undefined, options);
  }

  /** Lists the RecordSets of a specified type in a DNS zone. */
  async listRecordSetsByType(
    params: ZoneParams & { recordType: RecordType } & ListParams,
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}",
      { ...this.zoneValues(params), recordType: params.recordType }
    );
    return this.request<RecordSetListResult>("GET", path, this.listQuery(params), undefined, options);
  }

  /** Removes a RecordSet from a DNS zone. */
  async deleteRecordSet(
    params: RecordSetParams & { apiVersion?: string; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}",
      this.recordSetValues(params),
      ["relativeRecordSetName"]
    );
    await this.request<unknown>(
      "DELETE",
      path,
      this.versionQuery(params.apiVersion),
      undefined,
      options,
      this.conditionalHeaders(params.ifMatch, undefined)
    );
  }

  /** Gets a RecordSet. */
  async getRecordSet(
    params: RecordSetParams & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}",
      this.recordSetValues(params),
      ["relativeRecordSetName"]
    );
    return this.request<RecordSet>("GET", path, this.versionQuery(params.apiVersion), undefined, options);
  }

  /** Creates or updates a RecordSet within a DNS zone. */
  async createOrUpdateRecordSet(
    params: RecordSetParams & {
      apiVersion?: string;
      ifMatch?: string;
      ifNoneMatch?: string;
      body: RecordSet;
    },
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnszones/{zoneName}/{recordType}/{relativeRecordSetName}",
      this.recordSetValues(params),
      ["relativeRecordSetName"]
    );
    return this.request<RecordSet>(
      "PUT",
      path,
      this.versionQuery(params.apiVersion),
      params.body,
      options,
      this.conditionalHeaders(params.ifMatch, params.ifNoneMatch)
    );
  }

  private listQuery(params: ListParams): Record<string, QueryValue> {
    return {
      "$top": params.top,
      "$filter": params.filter,
      "api-version": params.apiVersion ?? this.apiVersion,
    };
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private zoneValues(params: ZoneParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      zoneName: params.zoneName,
    };
  }

  private recordSetValues(params: RecordSetParams): Record<string, string> {
    return {
      ...this.zoneValues(params),
      recordType: params.recordType,
      relativeRecordSetName: params.relativeRecordSetName,
    };
  }

  private conditionalHeaders(
    ifMatch: string | undefined,
    ifNoneMatch: string | undefined
  ): Record<string, string> {
    const headers: Record<string, string> = {};
    if (ifMatch !== undefined) {
      headers["If-Match"] = ifMatch;
    }
    if (ifNoneMatch !== undefined) {
      headers["If-None-Match"] = ifNoneMatch;
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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

/** Convenience factory mirroring `new AzureDnsClient(options)`. */
export function createClient(options: ClientOptions = {}): AzureDnsClient {
  return new AzureDnsClient(options);
}
