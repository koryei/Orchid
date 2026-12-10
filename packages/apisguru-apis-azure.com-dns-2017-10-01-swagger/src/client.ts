/**
 * Zero-dependency TypeScript SDK for the Azure DNS management API
 * (`apisguru-apis-azure.com-dns-2017-10-01-swagger`).
 *
 * DNS zones and record sets over Azure Resource Manager, using only Web
 * Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Azure DNS OpenAPI document. */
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

/** The DNS record types accepted by the `recordType` path parameter. */
export type RecordType = "A" | "AAAA" | "CAA" | "CNAME" | "MX" | "NS" | "PTR" | "SOA" | "SRV" | "TXT";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A reference to another resource. */
export interface SubResource {
  readonly id?: string;
}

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

/** The body of an error message. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error message returned by Azure Resource Manager. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** The properties of a DNS zone. */
export interface ZoneProperties {
  readonly maxNumberOfRecordSets?: number;
  readonly nameServers?: readonly string[];
  readonly numberOfRecordSets?: number;
}

/** Describes a DNS zone. */
export interface Zone {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: ZoneProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Describes a request to update a DNS zone. */
export interface ZoneUpdate {
  readonly tags?: Readonly<Record<string, string>>;
}

/** The response to a zone list operation. */
export interface ZoneListResult {
  readonly nextLink?: string;
  readonly value?: readonly Zone[];
}

/** The properties of the records in a record set. */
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
  readonly metadata?: Readonly<Record<string, string>>;
}

/** Describes a DNS record set. */
export interface RecordSet {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RecordSetProperties;
  readonly type?: string;
}

/** Parameters supplied to update a record set. */
export interface RecordSetUpdateParameters {
  readonly RecordSet?: RecordSet;
}

/** The response to a record set list operation. */
export interface RecordSetListResult {
  readonly nextLink?: string;
  readonly value?: readonly RecordSet[];
}

/** Constructor options for {@link DnsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-10-01`. */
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
const DEFAULT_API_VERSION = "2017-10-01";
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
  readonly headers?: Record<string, QueryValue>;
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (/[\r\n]/.test(value)) {
      throw new Error("Invalid CRLF sequence in path parameter");
    }
    if (key === "relativeRecordSetName") {
      // x-ms-skip-url-encoding: the record set name is a relative DNS name.
      for (const part of value.split("/")) {
        if (part === "..") {
          throw new Error("Path traversal segment rejected");
        }
      }
      return value.replace(/^\/+|\/+$/g, "");
    }
    return value
      .split("/")
      .filter((part) => part.length > 0)
      .map((part) => {
        if (part === "." || part === "..") {
          throw new Error("Path traversal segment rejected");
        }
        return encodeURIComponent(part);
      })
      .join("/");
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

/**
 * Typed client for the Azure DNS management API.
 *
 * @example
 * const client = new DnsClient({ token: process.env.AZURE_TOKEN });
 * const zones = await client.listZones(subscriptionId);
 */
export class DnsClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones` - lists zones in a subscription. */
  async listZones(
    subscriptionId: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ZoneListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/dnszones", {
      subscriptionId,
    });
    return this.send<ZoneListResult>("GET", path, { query: { "$top": params.top }, signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones` - lists zones in a resource group. */
  async listZonesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ZoneListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ZoneListResult>("GET", path, { query: { "$top": params.top }, signal: options.signal });
  }

  /** `DELETE .../dnsZones/{zoneName}` - deletes a DNS zone and all of its records. */
  async deleteZone(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      { subscriptionId, resourceGroupName, zoneName }
    );
    await this.sendRaw("DELETE", path, {
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `GET .../dnsZones/{zoneName}` - gets a DNS zone. */
  async getZone(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    options: RequestOptions = {}
  ): Promise<Zone> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      { subscriptionId, resourceGroupName, zoneName }
    );
    return this.send<Zone>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../dnsZones/{zoneName}` - updates a DNS zone. */
  async updateZone(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    body: ZoneUpdate,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<Zone> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      { subscriptionId, resourceGroupName, zoneName }
    );
    return this.send<Zone>("PATCH", path, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT .../dnsZones/{zoneName}` - creates or updates a DNS zone. */
  async createOrUpdateZone(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    body: Zone,
    params: { ifMatch?: string; ifNoneMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<Zone> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}",
      { subscriptionId, resourceGroupName, zoneName }
    );
    return this.send<Zone>("PUT", path, {
      body,
      headers: { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch },
      signal: options.signal,
    });
  }

  /** `GET .../dnsZones/{zoneName}/all` - lists all record sets in a zone. */
  async listAllRecordSetsByDnsZone(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    params: { top?: number; recordSetNameSuffix?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/all",
      { subscriptionId, resourceGroupName, zoneName }
    );
    return this.send<RecordSetListResult>("GET", path, {
      query: { "$top": params.top, "$recordsetnamesuffix": params.recordSetNameSuffix },
      signal: options.signal,
    });
  }

  /** `GET .../dnsZones/{zoneName}/recordsets` - lists all record sets in a zone. */
  async listRecordSetsByDnsZone(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    params: { top?: number; recordSetNameSuffix?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/recordsets",
      { subscriptionId, resourceGroupName, zoneName }
    );
    return this.send<RecordSetListResult>("GET", path, {
      query: { "$top": params.top, "$recordsetnamesuffix": params.recordSetNameSuffix },
      signal: options.signal,
    });
  }

  /** `GET .../dnsZones/{zoneName}/{recordType}` - lists record sets of one type. */
  async listRecordSetsByType(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    recordType: RecordType,
    params: { top?: number; recordSetNameSuffix?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}",
      { subscriptionId, resourceGroupName, zoneName, recordType }
    );
    return this.send<RecordSetListResult>("GET", path, {
      query: { "$top": params.top, "$recordsetnamesuffix": params.recordSetNameSuffix },
      signal: options.signal,
    });
  }

  /** `DELETE .../dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}` - deletes a record set. */
  async deleteRecordSet(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    recordType: RecordType,
    relativeRecordSetName: string,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.recordSetPath(subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName);
    await this.sendRaw("DELETE", path, {
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `GET .../dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}` - gets a record set. */
  async getRecordSet(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    recordType: RecordType,
    relativeRecordSetName: string,
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    const path = this.recordSetPath(subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName);
    return this.send<RecordSet>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}` - updates a record set. */
  async updateRecordSet(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    recordType: RecordType,
    relativeRecordSetName: string,
    body: RecordSet,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    const path = this.recordSetPath(subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName);
    return this.send<RecordSet>("PATCH", path, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT .../dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}` - creates or updates a record set. */
  async createOrUpdateRecordSet(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    recordType: RecordType,
    relativeRecordSetName: string,
    body: RecordSet,
    params: { ifMatch?: string; ifNoneMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    const path = this.recordSetPath(subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName);
    return this.send<RecordSet>("PUT", path, {
      body,
      headers: { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch },
      signal: options.signal,
    });
  }

  private recordSetPath(
    subscriptionId: string,
    resourceGroupName: string,
    zoneName: string,
    recordType: RecordType,
    relativeRecordSetName: string
  ): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/dnsZones/{zoneName}/{recordType}/{relativeRecordSetName}",
      { subscriptionId, resourceGroupName, zoneName, recordType, relativeRecordSetName }
    );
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined && value !== null && value !== "") {
            headers.set(key, sanitizeHeaderValue(String(value)));
          }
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

/** Convenience factory mirroring `new DnsClient(options)`. */
export function createClient(options: ClientOptions = {}): DnsClient {
  return new DnsClient(options);
}
