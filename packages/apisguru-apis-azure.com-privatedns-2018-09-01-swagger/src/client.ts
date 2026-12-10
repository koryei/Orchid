/**
 * Zero-dependency TypeScript SDK for the Azure Private DNS management API
 * (`apisguru-apis-azure.com-privatedns-2018-09-01-swagger`).
 *
 * Private DNS zones, record sets and virtual network links over Azure Resource
 * Manager, using only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ZONES = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/privateDnsZones";
const ZONE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones";
const ZONE = `${ZONE_BASE}/{privateZoneName}`;
const LINKS = `${ZONE}/virtualNetworkLinks`;
const LINK = `${LINKS}/{virtualNetworkLinkName}`;
const ALL_RECORD_SETS = `${ZONE}/ALL`;
const RECORD_SETS = `${ZONE}/{recordType}`;
const RECORD_SET = `${RECORD_SETS}/{relativeRecordSetName}`;

/** 100% of the operations defined in the Private DNS OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ZONES, operationId: "PrivateZones_List" },
  { method: "GET", path: ZONE_BASE, operationId: "PrivateZones_ListByResourceGroup" },
  { method: "DELETE", path: ZONE, operationId: "PrivateZones_Delete" },
  { method: "GET", path: ZONE, operationId: "PrivateZones_Get" },
  { method: "PATCH", path: ZONE, operationId: "PrivateZones_Update" },
  { method: "PUT", path: ZONE, operationId: "PrivateZones_CreateOrUpdate" },
  { method: "GET", path: ALL_RECORD_SETS, operationId: "RecordSets_List" },
  { method: "GET", path: LINKS, operationId: "VirtualNetworkLinks_List" },
  { method: "DELETE", path: LINK, operationId: "VirtualNetworkLinks_Delete" },
  { method: "GET", path: LINK, operationId: "VirtualNetworkLinks_Get" },
  { method: "PATCH", path: LINK, operationId: "VirtualNetworkLinks_Update" },
  { method: "PUT", path: LINK, operationId: "VirtualNetworkLinks_CreateOrUpdate" },
  { method: "GET", path: RECORD_SETS, operationId: "RecordSets_ListByType" },
  { method: "DELETE", path: RECORD_SET, operationId: "RecordSets_Delete" },
  { method: "GET", path: RECORD_SET, operationId: "RecordSets_Get" },
  { method: "PATCH", path: RECORD_SET, operationId: "RecordSets_Update" },
  { method: "PUT", path: RECORD_SET, operationId: "RecordSets_CreateOrUpdate" },
];

/** The DNS record types accepted by the record set operations. */
export type RecordType = "A" | "AAAA" | "CNAME" | "MX" | "PTR" | "SOA" | "SRV" | "TXT";

/** Provisioning state of a Private DNS resource. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** Status of a virtual network link. */
export type VirtualNetworkLinkState = "InProgress" | "Completed";

/** An A record. */
export interface ARecord {
  readonly ipv4Address?: string;
}

/** An AAAA record. */
export interface AaaaRecord {
  readonly ipv6Address?: string;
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

/** A PTR record. */
export interface PtrRecord {
  readonly ptrdname?: string;
}

/** An SOA record. */
export interface SoaRecord {
  readonly email?: string;
  readonly expireTime?: number;
  readonly host?: string;
  readonly minimumTtl?: number;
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

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** The core properties of ARM resources. */
export interface ResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The resource model definition for an ARM tracked top level resource. */
export interface TrackedResource extends ResourceBase {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Represents the properties of the Private DNS zone. */
export interface PrivateZoneProperties {
  readonly maxNumberOfRecordSets?: number;
  readonly maxNumberOfVirtualNetworkLinks?: number;
  readonly maxNumberOfVirtualNetworkLinksWithRegistration?: number;
  readonly numberOfRecordSets?: number;
  readonly numberOfVirtualNetworkLinks?: number;
  readonly numberOfVirtualNetworkLinksWithRegistration?: number;
  readonly provisioningState?: ProvisioningState;
}

/** Describes a Private DNS zone. */
export interface PrivateZone extends TrackedResource {
  readonly etag?: string;
  readonly properties?: PrivateZoneProperties;
}

/** The response to a Private DNS zone list operation. */
export interface PrivateZoneListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateZone[];
}

/** Represents the properties of the records in the record set. */
export interface RecordSetProperties {
  readonly aRecords?: readonly ARecord[];
  readonly aaaaRecords?: readonly AaaaRecord[];
  readonly cnameRecord?: CnameRecord;
  readonly fqdn?: string;
  readonly isAutoRegistered?: boolean;
  readonly metadata?: Readonly<Record<string, string>>;
  readonly mxRecords?: readonly MxRecord[];
  readonly ptrRecords?: readonly PtrRecord[];
  readonly soaRecord?: SoaRecord;
  readonly srvRecords?: readonly SrvRecord[];
  readonly ttl?: number;
  readonly txtRecords?: readonly TxtRecord[];
}

/** Describes a DNS record set in a Private DNS zone. */
export interface RecordSet extends ResourceBase {
  readonly etag?: string;
  readonly properties?: RecordSetProperties;
}

/** The response to a record set list operation. */
export interface RecordSetListResult {
  readonly nextLink?: string;
  readonly value?: readonly RecordSet[];
}

/** Represents the properties of the virtual network link. */
export interface VirtualNetworkLinkProperties {
  readonly provisioningState?: ProvisioningState;
  readonly registrationEnabled?: boolean;
  readonly virtualNetwork?: SubResource;
  readonly virtualNetworkLinkState?: VirtualNetworkLinkState;
}

/** Describes a link to a virtual network for a Private DNS zone. */
export interface VirtualNetworkLink extends TrackedResource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkLinkProperties;
}

/** The response to a list virtual network link operation. */
export interface VirtualNetworkLinkListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkLink[];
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link PrivateDnsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-09-01`. */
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
const DEFAULT_API_VERSION = "2018-09-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const RAW_PATH_PARAMS: ReadonlySet<string> = new Set(["relativeRecordSetName"]);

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
  readonly headers?: Record<string, string | undefined>;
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
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

function rawPathValue(key: string, value: string): string {
  const segments = value.split("/").filter((part) => part.length > 0);
  if (segments.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  for (const part of segments) {
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    if (/[\u0000-\u001f\u007f]/.test(part)) {
      throw new Error("Control character rejected in path parameter");
    }
  }
  return segments.join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return RAW_PATH_PARAMS.has(key) ? rawPathValue(key, value) : encodeSegment(key, value);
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
 * Typed client for the Azure Private DNS management API.
 *
 * @example
 * const client = new PrivateDnsClient({ token: process.env.AZURE_TOKEN });
 * const zones = await client.listPrivateZones(subscriptionId);
 */
export class PrivateDnsClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateDnsZones`. */
  async listPrivateZones(
    subscriptionId: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<PrivateZoneListResult> {
    const path = fillPath(ZONES, { subscriptionId });
    return this.send<PrivateZoneListResult>("GET", path, { query: { "$top": params.top }, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateDnsZones`. */
  async listPrivateZonesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<PrivateZoneListResult> {
    const path = fillPath(ZONE_BASE, { subscriptionId, resourceGroupName });
    return this.send<PrivateZoneListResult>("GET", path, { query: { "$top": params.top }, signal: options.signal });
  }

  /** `DELETE .../privateDnsZones/{privateZoneName}` - deletes a zone and all of its records. */
  async deletePrivateZone(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(ZONE, { subscriptionId, resourceGroupName, privateZoneName });
    await this.sendRaw("DELETE", path, { headers: { "If-Match": params.ifMatch }, signal: options.signal });
  }

  /** `GET .../privateDnsZones/{privateZoneName}` - retrieves the zone properties. */
  async getPrivateZone(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    options: RequestOptions = {}
  ): Promise<PrivateZone> {
    const path = fillPath(ZONE, { subscriptionId, resourceGroupName, privateZoneName });
    return this.send<PrivateZone>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../privateDnsZones/{privateZoneName}` - updates a zone without touching its links or records. */
  async updatePrivateZone(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    body: PrivateZone,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<PrivateZone> {
    const path = fillPath(ZONE, { subscriptionId, resourceGroupName, privateZoneName });
    return this.send<PrivateZone>("PATCH", path, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT .../privateDnsZones/{privateZoneName}` - creates or updates a zone. */
  async createOrUpdatePrivateZone(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    body: PrivateZone,
    params: { ifMatch?: string; ifNoneMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<PrivateZone> {
    const path = fillPath(ZONE, { subscriptionId, resourceGroupName, privateZoneName });
    return this.send<PrivateZone>("PUT", path, {
      body,
      headers: { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch },
      signal: options.signal,
    });
  }

  /** `GET .../privateDnsZones/{privateZoneName}/ALL` - lists every record set in a zone. */
  async listRecordSets(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    params: { top?: number; recordSetNameSuffix?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    const path = fillPath(ALL_RECORD_SETS, { subscriptionId, resourceGroupName, privateZoneName });
    return this.send<RecordSetListResult>("GET", path, {
      query: { "$top": params.top, "$recordsetnamesuffix": params.recordSetNameSuffix },
      signal: options.signal,
    });
  }

  /** `GET .../privateDnsZones/{privateZoneName}/virtualNetworkLinks`. */
  async listVirtualNetworkLinks(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkLinkListResult> {
    const path = fillPath(LINKS, { subscriptionId, resourceGroupName, privateZoneName });
    return this.send<VirtualNetworkLinkListResult>("GET", path, {
      query: { "$top": params.top },
      signal: options.signal,
    });
  }

  /** `DELETE .../virtualNetworkLinks/{virtualNetworkLinkName}`. */
  async deleteVirtualNetworkLink(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    virtualNetworkLinkName: string,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(LINK, { subscriptionId, resourceGroupName, privateZoneName, virtualNetworkLinkName });
    await this.sendRaw("DELETE", path, { headers: { "If-Match": params.ifMatch }, signal: options.signal });
  }

  /** `GET .../virtualNetworkLinks/{virtualNetworkLinkName}`. */
  async getVirtualNetworkLink(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    virtualNetworkLinkName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkLink> {
    const path = fillPath(LINK, { subscriptionId, resourceGroupName, privateZoneName, virtualNetworkLinkName });
    return this.send<VirtualNetworkLink>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../virtualNetworkLinks/{virtualNetworkLinkName}`. */
  async updateVirtualNetworkLink(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    virtualNetworkLinkName: string,
    body: VirtualNetworkLink,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkLink> {
    const path = fillPath(LINK, { subscriptionId, resourceGroupName, privateZoneName, virtualNetworkLinkName });
    return this.send<VirtualNetworkLink>("PATCH", path, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT .../virtualNetworkLinks/{virtualNetworkLinkName}`. */
  async createOrUpdateVirtualNetworkLink(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    virtualNetworkLinkName: string,
    body: VirtualNetworkLink,
    params: { ifMatch?: string; ifNoneMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualNetworkLink> {
    const path = fillPath(LINK, { subscriptionId, resourceGroupName, privateZoneName, virtualNetworkLinkName });
    return this.send<VirtualNetworkLink>("PUT", path, {
      body,
      headers: { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch },
      signal: options.signal,
    });
  }

  /** `GET .../privateDnsZones/{privateZoneName}/{recordType}` - lists record sets of one type. */
  async listRecordSetsByType(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    recordType: RecordType,
    params: { top?: number; recordSetNameSuffix?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecordSetListResult> {
    const path = fillPath(RECORD_SETS, { subscriptionId, resourceGroupName, privateZoneName, recordType });
    return this.send<RecordSetListResult>("GET", path, {
      query: { "$top": params.top, "$recordsetnamesuffix": params.recordSetNameSuffix },
      signal: options.signal,
    });
  }

  /** `DELETE .../{recordType}/{relativeRecordSetName}`. */
  async deleteRecordSet(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    recordType: RecordType,
    relativeRecordSetName: string,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(RECORD_SET, {
      subscriptionId,
      resourceGroupName,
      privateZoneName,
      recordType,
      relativeRecordSetName,
    });
    await this.sendRaw("DELETE", path, { headers: { "If-Match": params.ifMatch }, signal: options.signal });
  }

  /** `GET .../{recordType}/{relativeRecordSetName}`. */
  async getRecordSet(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    recordType: RecordType,
    relativeRecordSetName: string,
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    const path = fillPath(RECORD_SET, {
      subscriptionId,
      resourceGroupName,
      privateZoneName,
      recordType,
      relativeRecordSetName,
    });
    return this.send<RecordSet>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../{recordType}/{relativeRecordSetName}`. */
  async updateRecordSet(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    recordType: RecordType,
    relativeRecordSetName: string,
    body: RecordSet,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    const path = fillPath(RECORD_SET, {
      subscriptionId,
      resourceGroupName,
      privateZoneName,
      recordType,
      relativeRecordSetName,
    });
    return this.send<RecordSet>("PATCH", path, {
      body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT .../{recordType}/{relativeRecordSetName}`. */
  async createOrUpdateRecordSet(
    subscriptionId: string,
    resourceGroupName: string,
    privateZoneName: string,
    recordType: RecordType,
    relativeRecordSetName: string,
    body: RecordSet,
    params: { ifMatch?: string; ifNoneMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecordSet> {
    const path = fillPath(RECORD_SET, {
      subscriptionId,
      resourceGroupName,
      privateZoneName,
      recordType,
      relativeRecordSetName,
    });
    return this.send<RecordSet>("PUT", path, {
      body,
      headers: { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch },
      signal: options.signal,
    });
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
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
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

/** Convenience factory mirroring `new PrivateDnsClient(options)`. */
export function createClient(options: ClientOptions = {}): PrivateDnsClient {
  return new PrivateDnsClient(options);
}
