/**
 * Zero-dependency TypeScript SDK for the Azure DNS Management Client
 * (`apisguru-apis-azure.com-dns-2018-03-01-preview-swagger`).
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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
    operationId: "Zones_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
    operationId: "Zones_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/all",
    operationId: "RecordSets_ListAllByDnsZone",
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** DNS record types supported by the service. */
export type RecordType = "A" | "AAAA" | "CAA" | "CNAME" | "MX" | "NS" | "PTR" | "SOA" | "SRV" | "TXT";

/** Public or private DNS zone. */
export type ZoneType = "Public" | "Private";

/** An A record. */
export interface ARecord {
  readonly ipv4Address?: string;
}

/** An AAAA record. */
export interface AaaaRecord {
  readonly ipv6Address?: string;
}

/** A CAA record. */
export interface CaaRecord {
  readonly flags?: number;
  readonly tag?: string;
  readonly value?: string;
}

/** A CNAME record. */
export interface CnameRecord {
  readonly cname?: string;
}

/** An MX record. */
export interface MxRecord {
  readonly exchange?: string;
  readonly preference?: number;
}

/** An NS record. */
export interface NsRecord {
  readonly nsdname?: string;
}

/** A PTR record. */
export interface PtrRecord {
  readonly ptrdname?: string;
}

/** An SOA record. */
export interface SoaRecord {
  readonly email?: string;
  readonly expireTime?: number;
  readonly host?: string;
  readonly minimumTTL?: number;
  readonly refreshTime?: number;
  readonly retryTime?: number;
  readonly serialNumber?: number;
}

/** An SRV record. */
export interface SrvRecord {
  readonly port?: number;
  readonly priority?: number;
  readonly target?: string;
  readonly weight?: number;
}

/** A TXT record. */
export interface TxtRecord {
  readonly value?: readonly string[];
}

/** A reference to another resource. */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a record set. */
export interface RecordSetProperties {
  readonly AAAARecords?: readonly AaaaRecord[];
  readonly ARecords?: readonly ARecord[];
  readonly CNAMERecord?: CnameRecord;
  readonly MXRecords?: readonly MxRecord[];
  readonly NSRecords?: readonly NsRecord[];
  readonly PTRRecords?: readonly PtrRecord[];
  readonly SOARecord?: SoaRecord;
  readonly SRVRecords?: readonly SrvRecord[];
  readonly TTL?: number;
  readonly TXTRecords?: readonly TxtRecord[];
  readonly caaRecords?: readonly CaaRecord[];
  readonly fqdn?: string;
  readonly metadata?: Record<string, string>;
}

/** A DNS record set. */
export interface RecordSet {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RecordSetProperties;
  readonly type?: string;
}

/** Response of a record set list operation. */
export interface RecordSetListResult {
  readonly nextLink?: string;
  readonly value?: readonly RecordSet[];
}

/** Properties of a DNS zone. */
export interface ZoneProperties {
  readonly maxNumberOfRecordSets?: number;
  readonly nameServers?: readonly string[];
  readonly numberOfRecordSets?: number;
  readonly registrationVirtualNetworks?: readonly SubResource[];
  readonly resolutionVirtualNetworks?: readonly SubResource[];
  readonly zoneType?: ZoneType;
}

/** A DNS zone. */
export interface Zone {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: ZoneProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Patched zone payload. */
export interface ZoneUpdate {
  readonly tags?: Record<string, string>;
}

/** Response of a zone list operation. */
export interface ZoneListResult {
  readonly nextLink?: string;
  readonly value?: readonly Zone[];
}

/** Body of an error message. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error message returned by the service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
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

/** Common `api-version` query parameter. */
export interface ApiVersionParam {
  apiVersion?: string;
}

/** Scope of a subscription-wide operation. */
export interface SubscriptionScope extends ApiVersionParam {
  subscriptionId: string;
}

/** Scope of a resource-group operation. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope of a DNS zone operation. */
export interface ZoneScope extends ResourceGroupScope {
  zoneName: string;
}

/** Scope of a record-type wide operation. */
export interface RecordTypeScope extends ZoneScope {
  recordType: RecordType;
}

/** Scope of a single record set operation. */
export interface RecordSetScope extends RecordTypeScope {
  relativeRecordSetName: string;
}

/** Paging and filtering accepted by the list operations. */
export interface ListParams {
  top?: number;
  recordSetNameSuffix?: string;
}

/** Conditional request headers accepted by the mutating operations. */
export interface ConditionalHeaders {
  ifMatch?: string;
  ifNoneMatch?: string;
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
const DEFAULT_API_VERSION = "2018-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const API_SEGMENT = `/providers/Microsoft.Network/dnsZones`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function encodeRecordName(value: string): string {
  if (value.length === 0) {
    throw new Error("Missing required path parameter: relativeRecordSetName");
  }
  return value
    .split("/")
    .map((part) => {
      if (part === "." || part === "..") {
        throw new Error("Path traversal sequence rejected in relativeRecordSetName");
      }
      return encodeURIComponent(part);
    })
    .join("/");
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

function zonePath(params: ZoneScope): string {
  return (
    `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    `${API_SEGMENT}/${encodeSegment(params.zoneName, "zoneName")}`
  );
}

function recordSetPath(params: RecordSetScope): string {
  return (
    `${zonePath(params)}/${encodeSegment(params.recordType, "recordType")}` +
    `/${encodeRecordName(params.relativeRecordSetName)}`
  );
}

function recordTypePath(params: RecordTypeScope): string {
  return `${zonePath(params)}/${encodeSegment(params.recordType, "recordType")}`;
}

function listQuery(params: ApiVersionParam, list: ListParams, fallback: string): Record<string, QueryValue> {
  return {
    $top: list.top,
    $recordsetnamesuffix: list.recordSetNameSuffix,
    "api-version": params.apiVersion ?? fallback,
  };
}

function conditional(headers: ConditionalHeaders): Record<string, string> {
  const out: Record<string, string> = {};
  if (headers.ifMatch !== undefined) {
    out["If-Match"] = headers.ifMatch;
  }
  if (headers.ifNoneMatch !== undefined) {
    out["If-None-Match"] = headers.ifNoneMatch;
  }
  return out;
}

/**
 * Typed client for the Azure DNS Management service.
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones` — list zones in a subscription. */
  async zonesList(params: SubscriptionScope & ListParams, options: RequestOptions = {}): Promise<ZoneListResult> {
    return this.request<ZoneListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/dnszones`,
      listQuery(params, params, this.apiVersion),
      undefined,
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones` — list zones in a resource group. */
  async zonesListByResourceGroup(
    params: ResourceGroupScope & ListParams,
    options: RequestOptions = {}
  ): Promise<ZoneListResult> {
    return this.request<ZoneListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
        `${API_SEGMENT}`,
      listQuery(params, params, this.apiVersion),
      undefined,
      {},
      options
    );
  }

  /** `GET .../dnsZones/{zoneName}` — get a zone. */
  async zonesGet(params: ZoneScope, options: RequestOptions = {}): Promise<Zone> {
    return this.request<Zone>(
      "GET",
      zonePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      {},
      options
    );
  }

  /** `PUT .../dnsZones/{zoneName}` — create or update a zone. */
  async zonesCreateOrUpdate(
    params: ZoneScope & ConditionalHeaders,
    body: Zone,
    options: RequestOptions = {}
  ): Promise<Zone> {
    return this.request<Zone>(
      "PUT",
      zonePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      conditional(params),
      options
    );
  }

  /** `PATCH .../dnsZones/{zoneName}` — update zone tags. */
  async zonesUpdate(
    params: ZoneScope & ConditionalHeaders,
    body: ZoneUpdate,
    options: RequestOptions = {}
  ): Promise<Zone> {
    return this.request<Zone>(
      "PATCH",
      zonePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      conditional(params),
      options
    );
  }

  /** `DELETE .../dnsZones/{zoneName}` — delete a zone and all of its record sets. */
  async zonesDelete(params: ZoneScope & ConditionalHeaders, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      zonePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      conditional(params),
      options
    );
  }

  /** `GET .../dnsZones/{zoneName}/all` — list every record set in a zone. */
  async recordSetsListAllByDnsZone(
    params: ZoneScope & ListParams,
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    return this.request<RecordSetListResult>(
      "GET",
      `${zonePath(params)}/all`,
      listQuery(params, params, this.apiVersion),
      undefined,
      {},
      options
    );
  }

  /** `GET .../dnsZones/{zoneName}/recordsets` — list record sets in a zone. */
  async recordSetsListByDnsZone(
    params: ZoneScope & ListParams,
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    return this.request<RecordSetListResult>(
      "GET",
      `${zonePath(params)}/recordsets`,
      listQuery(params, params, this.apiVersion),
      undefined,
      {},
      options
    );
  }

  /** `GET .../dnsZones/{zoneName}/{recordType}` — list record sets of one type. */
  async recordSetsListByType(
    params: RecordTypeScope & ListParams,
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    return this.request<RecordSetListResult>(
      "GET",
      recordTypePath(params),
      listQuery(params, params, this.apiVersion),
      undefined,
      {},
      options
    );
  }

  /** `GET .../{recordType}/{relativeRecordSetName}` — get a record set. */
  async recordSetsGet(params: RecordSetScope, options: RequestOptions = {}): Promise<RecordSet> {
    return this.request<RecordSet>(
      "GET",
      recordSetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      {},
      options
    );
  }

  /** `PUT .../{recordType}/{relativeRecordSetName}` — create or update a record set. */
  async recordSetsCreateOrUpdate(
    params: RecordSetScope & ConditionalHeaders,
    body: RecordSet,
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    return this.request<RecordSet>(
      "PUT",
      recordSetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      conditional(params),
      options
    );
  }

  /** `PATCH .../{recordType}/{relativeRecordSetName}` — update a record set. */
  async recordSetsUpdate(
    params: RecordSetScope & ConditionalHeaders,
    body: RecordSet,
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    return this.request<RecordSet>(
      "PATCH",
      recordSetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      conditional(params),
      options
    );
  }

  /** `DELETE .../{recordType}/{relativeRecordSetName}` — delete a record set. */
  async recordSetsDelete(params: RecordSetScope & ConditionalHeaders, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      recordSetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      conditional(params),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", "application/json");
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
