/**
 * Zero-dependency TypeScript SDK for the Azure DNS Management API (2017-09-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type RecordType = "A" | "AAAA" | "CAA" | "CNAME" | "MX" | "NS" | "PTR" | "SOA" | "SRV" | "TXT";

export interface ARecord {
  ipv4Address?: string;
}

export interface AaaaRecord {
  ipv6Address?: string;
}

export interface CaaRecord {
  flags?: number;
  tag?: string;
  value?: string;
}

export interface CnameRecord {
  cname?: string;
}

export interface MxRecord {
  exchange?: string;
  preference?: number;
}

export interface NsRecord {
  nsdname?: string;
}

export interface PtrRecord {
  ptrdname?: string;
}

export interface SoaRecord {
  email?: string;
  expireTime?: number;
  host?: string;
  minimumTTL?: number;
  refreshTime?: number;
  retryTime?: number;
  serialNumber?: number;
}

export interface SrvRecord {
  port?: number;
  priority?: number;
  target?: string;
  weight?: number;
}

export interface TxtRecord {
  value?: string[];
}

export interface CloudErrorBody {
  code?: string;
  details?: CloudErrorBody[];
  message?: string;
  target?: string;
}

export interface CloudError {
  error?: CloudErrorBody;
}

export interface RecordSetProperties {
  AAAARecords?: AaaaRecord[];
  ARecords?: ARecord[];
  CNAMERecord?: CnameRecord;
  MXRecords?: MxRecord[];
  NSRecords?: NsRecord[];
  PTRRecords?: PtrRecord[];
  SOARecord?: SoaRecord;
  SRVRecords?: SrvRecord[];
  TTL?: number;
  TXTRecords?: TxtRecord[];
  caaRecords?: CaaRecord[];
  fqdn?: string;
  metadata?: Record<string, string>;
}

export interface RecordSet {
  etag?: string;
  id?: string;
  name?: string;
  properties?: RecordSetProperties;
  type?: string;
}

export interface RecordSetListResult {
  nextLink?: string;
  value?: RecordSet[];
}

export interface ZoneProperties {
  maxNumberOfRecordSets?: number;
  nameServers?: string[];
  numberOfRecordSets?: number;
}

export interface Zone {
  etag?: string;
  id?: string;
  location: string;
  name?: string;
  properties?: ZoneProperties;
  tags?: Record<string, string>;
  type?: string;
}

export interface ZoneListResult {
  nextLink?: string;
  value?: Zone[];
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

export interface ZoneScope extends SubscriptionScope {
  resourceGroupName: string;
  zoneName: string;
}

export interface RecordSetScope extends ZoneScope {
  recordType: RecordType;
  relativeRecordSetName: string;
}

export interface ListZonesParams extends SubscriptionScope {
  top?: number;
}

export interface ListZonesByResourceGroupParams extends SubscriptionScope {
  resourceGroupName: string;
  top?: number;
}

export interface ListRecordSetsByZoneParams extends ZoneScope {
  top?: number;
  recordsetnamesuffix?: string;
}

export interface ListRecordSetsByTypeParams extends ZoneScope {
  recordType: RecordType;
  top?: number;
  recordsetnamesuffix?: string;
}

export interface EtagOptions {
  ifMatch?: string;
  ifNoneMatch?: string;
}

export interface CreateOrUpdateZoneParams extends ZoneScope, EtagOptions {
  body: Zone;
}

export interface CreateOrUpdateRecordSetParams extends RecordSetScope, EtagOptions {
  body: RecordSet;
}

export interface UpdateRecordSetParams extends RecordSetScope, EtagOptions {
  body: RecordSet;
}

export interface DeleteZoneParams extends ZoneScope, EtagOptions {}

export interface DeleteRecordSetParams extends RecordSetScope, EtagOptions {}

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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones",
    operationId: "Zones_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones",
    operationId: "Zones_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
    operationId: "Zones_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
    operationId: "Zones_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
    operationId: "Zones_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets",
    operationId: "RecordSets_ListByDnsZone",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}",
    operationId: "RecordSets_ListByType",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
    operationId: "RecordSets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
    operationId: "RecordSets_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
    operationId: "RecordSets_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
    operationId: "RecordSets_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-09-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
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

export class DnsClient {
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
    body?: unknown,
    extraHeaders?: Record<string, string | undefined>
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
      if (extraHeaders) {
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value === undefined) continue;
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, value);
        }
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

  /** Lists the DNS zones in all resource groups in a subscription. */
  async listZones(params: ListZonesParams): Promise<ZoneListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ZoneListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones", { subscriptionId }),
      { $top: params.top }
    );
  }

  /** Lists the DNS zones within a resource group. */
  async listZonesByResourceGroup(params: ListZonesByResourceGroupParams): Promise<ZoneListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ZoneListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones",
        { subscriptionId, resourceGroupName }
      ),
      { $top: params.top }
    );
  }

  /** Deletes a DNS zone. All DNS records in the zone are deleted as well. */
  async deleteZone(params: DeleteZoneParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const zoneName = requireValue("zoneName", params.zoneName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
        { subscriptionId, resourceGroupName, zoneName }
      ),
      {},
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** Gets a DNS zone, retrieving the zone properties but not the record sets. */
  async getZone(params: ZoneScope): Promise<Zone | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const zoneName = requireValue("zoneName", params.zoneName);
    return this.request<Zone | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
        { subscriptionId, resourceGroupName, zoneName }
      ),
      {}
    );
  }

  /** Creates or updates a DNS zone. Does not modify the records within the zone. */
  async createOrUpdateZone(params: CreateOrUpdateZoneParams): Promise<Zone | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const zoneName = requireValue("zoneName", params.zoneName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Zone | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
        { subscriptionId, resourceGroupName, zoneName }
      ),
      {},
      params.body,
      { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch }
    );
  }

  /** Lists all record sets in a DNS zone. */
  async listRecordSetsByDnsZone(params: ListRecordSetsByZoneParams): Promise<RecordSetListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const zoneName = requireValue("zoneName", params.zoneName);
    return this.request<RecordSetListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets",
        { subscriptionId, resourceGroupName, zoneName }
      ),
      { $top: params.top, $recordsetnamesuffix: params.recordsetnamesuffix }
    );
  }

  /** Lists the record sets of a specified type in a DNS zone. */
  async listRecordSetsByType(params: ListRecordSetsByTypeParams): Promise<RecordSetListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const zoneName = requireValue("zoneName", params.zoneName);
    const recordType = requireValue("recordType", params.recordType);
    return this.request<RecordSetListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}",
        { subscriptionId, resourceGroupName, zoneName, recordType }
      ),
      { $top: params.top, $recordsetnamesuffix: params.recordsetnamesuffix }
    );
  }

  /** Deletes a record set from a DNS zone. */
  async deleteRecordSet(params: DeleteRecordSetParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const zoneName = requireValue("zoneName", params.zoneName);
    const recordType = requireValue("recordType", params.recordType);
    const relativeRecordSetName = requireValue("relativeRecordSetName", params.relativeRecordSetName);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
        { subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName }
      ),
      {},
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** Gets a record set. */
  async getRecordSet(params: RecordSetScope): Promise<RecordSet | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const zoneName = requireValue("zoneName", params.zoneName);
    const recordType = requireValue("recordType", params.recordType);
    const relativeRecordSetName = requireValue("relativeRecordSetName", params.relativeRecordSetName);
    return this.request<RecordSet | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
        { subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName }
      ),
      {}
    );
  }

  /** Updates a record set within a DNS zone. */
  async updateRecordSet(params: UpdateRecordSetParams): Promise<RecordSet | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const zoneName = requireValue("zoneName", params.zoneName);
    const recordType = requireValue("recordType", params.recordType);
    const relativeRecordSetName = requireValue("relativeRecordSetName", params.relativeRecordSetName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<RecordSet | undefined>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
        { subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName }
      ),
      {},
      params.body,
      { "If-Match": params.ifMatch }
    );
  }

  /** Creates or updates a record set within a DNS zone. */
  async createOrUpdateRecordSet(params: CreateOrUpdateRecordSetParams): Promise<RecordSet | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const zoneName = requireValue("zoneName", params.zoneName);
    const recordType = requireValue("recordType", params.recordType);
    const relativeRecordSetName = requireValue("relativeRecordSetName", params.relativeRecordSetName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<RecordSet | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
        { subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName }
      ),
      {},
      params.body,
      { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch }
    );
  }
}

export function createClient(options: ClientOptions = {}): DnsClient {
  return new DnsClient(options);
}
