/**
 * Zero-dependency TypeScript SDK for the Azure DNS Management API
 * (`apisguru-apis-azure.com-dns-2018-05-01-swagger`).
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
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones", operationId: "Zones_List" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/getDnsResourceReference", operationId: "DnsResourceReference_GetByTargetResources" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones", operationId: "Zones_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}", operationId: "Zones_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}", operationId: "Zones_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}", operationId: "Zones_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}", operationId: "Zones_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/all", operationId: "RecordSets_ListAllByDnsZone" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets", operationId: "RecordSets_ListByDnsZone" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}", operationId: "RecordSets_ListByType" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}", operationId: "RecordSets_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}", operationId: "RecordSets_Get" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}", operationId: "RecordSets_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}", operationId: "RecordSets_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The kind of DNS record set handled by the RecordSets operations. */
export type RecordType = "A" | "AAAA" | "CAA" | "CNAME" | "MX" | "NS" | "PTR" | "SOA" | "SRV" | "TXT";

/** Public or private DNS zone flavour. */
export type ZoneType = "Public" | "Private";

/** A reference to another Azure resource. */
export interface SubResource {
  id?: string;
}

/** An A record. */
export interface ARecord {
  ipv4Address?: string;
}

/** An AAAA record. */
export interface AaaaRecord {
  ipv6Address?: string;
}

/** A CAA record. */
export interface CaaRecord {
  flags?: number;
  tag?: string;
  value?: string;
}

/** A CNAME record. */
export interface CnameRecord {
  cname?: string;
}

/** An MX record. */
export interface MxRecord {
  exchange?: string;
  preference?: number;
}

/** An NS record. */
export interface NsRecord {
  nsdname?: string;
}

/** A PTR record. */
export interface PtrRecord {
  ptrdname?: string;
}

/** An SOA record. */
export interface SoaRecord {
  email?: string;
  expireTime?: number;
  host?: string;
  minimumTTL?: number;
  refreshTime?: number;
  retryTime?: number;
  serialNumber?: number;
}

/** An SRV record. */
export interface SrvRecord {
  port?: number;
  priority?: number;
  target?: string;
  weight?: number;
}

/** A TXT record. */
export interface TxtRecord {
  value?: string[];
}

/** Properties shared by every record set. */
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
  provisioningState?: string;
  targetResource?: SubResource;
}

/** Describes a DNS record set. */
export interface RecordSet {
  etag?: string;
  id?: string;
  name?: string;
  properties?: RecordSetProperties;
  type?: string;
}

/** The response to a record set list operation. */
export interface RecordSetListResult {
  nextLink?: string;
  value?: RecordSet[];
}

/** Properties of a DNS zone. */
export interface ZoneProperties {
  maxNumberOfRecordSets?: number;
  nameServers?: string[];
  numberOfRecordSets?: number;
  registrationVirtualNetworks?: SubResource[];
  resolutionVirtualNetworks?: SubResource[];
  zoneType?: ZoneType;
}

/** Describes a DNS zone. */
export interface Zone {
  etag?: string;
  id?: string;
  location: string;
  name?: string;
  properties?: ZoneProperties;
  tags?: Record<string, string>;
  type?: string;
}

/** Describes a request to update a DNS zone. */
export interface ZoneUpdate {
  tags?: Record<string, string>;
}

/** The response to a zone list or list-all operation. */
export interface ZoneListResult {
  nextLink?: string;
  value?: Zone[];
}

/** Represents a single Azure resource and its referencing DNS records. */
export interface DnsResourceReference {
  dnsResources?: SubResource[];
  targetResource?: SubResource;
}

/** Request body for the DNS resource reference lookup. */
export interface DnsResourceReferenceRequest {
  properties?: {
    targetResources?: SubResource[];
  };
}

/** Result of the DNS resource reference lookup. */
export interface DnsResourceReferenceResult {
  properties?: {
    dnsResourceReferences?: DnsResourceReference[];
  };
}

/** The error body returned by ARM on failures. */
export interface CloudErrorBody {
  code?: string;
  details?: CloudErrorBody[];
  message?: string;
  target?: string;
}

/** An ARM error message. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Paging options shared by the list operations. */
export interface ListParams {
  top?: number;
  recordSetNameSuffix?: string;
}

/** Options accepted by the subscription-scoped zone list. */
export interface ZonesListParams extends ListParams {
  subscriptionId: string;
}

/** Options accepted by the resource-group-scoped zone list. */
export interface ZonesListByResourceGroupParams extends ListParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Options accepted by the zone resource operations. */
export interface ZoneParams {
  subscriptionId: string;
  resourceGroupName: string;
  zoneName: string;
  ifMatch?: string;
  ifNoneMatch?: string;
}

/** Options accepted by the record set list operations. */
export interface RecordSetsListParams extends ListParams {
  subscriptionId: string;
  resourceGroupName: string;
  zoneName: string;
}

/** Options accepted by the record-set-by-type list operation. */
export interface RecordSetsListByTypeParams extends RecordSetsListParams {
  recordType: RecordType;
}

/** Options accepted by the record set resource operations. */
export interface RecordSetParams {
  subscriptionId: string;
  resourceGroupName: string;
  zoneName: string;
  recordType: RecordType;
  relativeRecordSetName: string;
  ifMatch?: string;
  ifNoneMatch?: string;
}

/** Options accepted by the DNS resource reference operation. */
export interface DnsResourceReferenceParams {
  subscriptionId: string;
  body: DnsResourceReferenceRequest;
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
const DEFAULT_API_VERSION = "2018-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNENCODED_PARAMS = new Set<string>(["relativeRecordSetName"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (!UNENCODED_PARAMS.has(name)) {
    return encodeURIComponent(value);
  }
  if (/(^|\/)\.\.(\/|$)/.test(value) || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${name}`);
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

/** Path parameters substituted into an endpoint template. */
export type PathParams = Record<string, string>;

/**
 * Typed client for the Azure DNS Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const zones = await client.zonesList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** Expand a path template such as `/zones/{zoneName}` with encoded parameters. */
  static expandPath(template: string, params: PathParams): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => encodePathParam(name, params[name] ?? ""));
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones` */
  async zonesList(params: ZonesListParams, options: RequestOptions = {}): Promise<ZoneListResult> {
    return this.request<ZoneListResult>(
      "GET",
      OrchidClient.expandPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones",
        { subscriptionId: params.subscriptionId }
      ),
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones` */
  async zonesListByResourceGroup(
    params: ZonesListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ZoneListResult> {
    return this.request<ZoneListResult>(
      "GET",
      OrchidClient.expandPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones",
        { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
      ),
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../dnsZones/{zoneName}` */
  async zonesGet(params: ZoneParams, options: RequestOptions = {}): Promise<Zone> {
    return this.request<Zone>("GET", this.zonePath(params), {}, undefined, options);
  }

  /** `PUT .../dnsZones/{zoneName}` */
  async zonesCreateOrUpdate(
    params: ZoneParams & { body: Zone },
    options: RequestOptions = {}
  ): Promise<Zone> {
    return this.request<Zone>(
      "PUT",
      this.zonePath(params),
      {},
      params.body,
      options,
      this.matchHeaders(params)
    );
  }

  /** `PATCH .../dnsZones/{zoneName}` */
  async zonesUpdate(
    params: ZoneParams & { body: ZoneUpdate },
    options: RequestOptions = {}
  ): Promise<Zone> {
    return this.request<Zone>(
      "PATCH",
      this.zonePath(params),
      {},
      params.body,
      options,
      this.matchHeaders(params)
    );
  }

  /** `DELETE .../dnsZones/{zoneName}` */
  async zonesDelete(params: ZoneParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.zonePath(params),
      {},
      undefined,
      options,
      this.matchHeaders(params)
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/getDnsResourceReference` */
  async dnsResourceReferenceGetByTargetResources(
    params: DnsResourceReferenceParams,
    options: RequestOptions = {}
  ): Promise<DnsResourceReferenceResult> {
    return this.request<DnsResourceReferenceResult>(
      "POST",
      OrchidClient.expandPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Network/getDnsResourceReference",
        { subscriptionId: params.subscriptionId }
      ),
      {},
      params.body,
      options
    );
  }

  /** `GET .../dnsZones/{zoneName}/all` */
  async recordSetsListAllByDnsZone(
    params: RecordSetsListParams,
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    return this.request<RecordSetListResult>(
      "GET",
      `${this.zonePath(params)}/all`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../dnsZones/{zoneName}/recordsets` */
  async recordSetsListByDnsZone(
    params: RecordSetsListParams,
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    return this.request<RecordSetListResult>(
      "GET",
      `${this.zonePath(params)}/recordsets`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../dnsZones/{zoneName}/{recordType}` */
  async recordSetsListByType(
    params: RecordSetsListByTypeParams,
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    return this.request<RecordSetListResult>(
      "GET",
      `${this.zonePath(params)}/${encodeURIComponent(params.recordType)}`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../{recordType}/{relativeRecordSetName}` */
  async recordSetsGet(params: RecordSetParams, options: RequestOptions = {}): Promise<RecordSet> {
    return this.request<RecordSet>("GET", this.recordSetPath(params), {}, undefined, options);
  }

  /** `PUT .../{recordType}/{relativeRecordSetName}` */
  async recordSetsCreateOrUpdate(
    params: RecordSetParams & { body: RecordSet },
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    return this.request<RecordSet>(
      "PUT",
      this.recordSetPath(params),
      {},
      params.body,
      options,
      this.matchHeaders(params)
    );
  }

  /** `PATCH .../{recordType}/{relativeRecordSetName}` */
  async recordSetsUpdate(
    params: RecordSetParams & { body: RecordSet },
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    return this.request<RecordSet>(
      "PATCH",
      this.recordSetPath(params),
      {},
      params.body,
      options,
      this.matchHeaders(params)
    );
  }

  /** `DELETE .../{recordType}/{relativeRecordSetName}` */
  async recordSetsDelete(params: RecordSetParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.recordSetPath(params),
      {},
      undefined,
      options,
      this.matchHeaders(params)
    );
  }

  private listQuery(params: ListParams): Record<string, QueryValue> {
    return { $top: params.top, $recordsetnamesuffix: params.recordSetNameSuffix };
  }

  private matchHeaders(params: { ifMatch?: string; ifNoneMatch?: string }): Record<string, string> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) headers["If-Match"] = params.ifMatch;
    if (params.ifNoneMatch !== undefined) headers["If-None-Match"] = params.ifNoneMatch;
    return headers;
  }

  private zonePath(params: { subscriptionId: string; resourceGroupName: string; zoneName: string }): string {
    return OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        zoneName: params.zoneName,
      }
    );
  }

  private recordSetPath(params: RecordSetParams): string {
    return OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        zoneName: params.zoneName,
        recordType: params.recordType,
        relativeRecordSetName: params.relativeRecordSetName,
      }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
