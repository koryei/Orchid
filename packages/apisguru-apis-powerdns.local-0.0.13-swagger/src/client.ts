/**
 * Zero-dependency TypeScript SDK for the PowerDNS Authoritative HTTP API
 * (`apisguru-apis-powerdns.local-0.0.13-swagger`).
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
  { method: "GET", path: "/servers", operationId: "listServers" },
  { method: "GET", path: "/servers/{server_id}", operationId: "listServer" },
  { method: "PUT", path: "/servers/{server_id}/cache/flush", operationId: "cacheFlushByName" },
  { method: "GET", path: "/servers/{server_id}/config", operationId: "getConfig" },
  { method: "GET", path: "/servers/{server_id}/config/{config_setting_name}", operationId: "getConfigSetting" },
  { method: "GET", path: "/servers/{server_id}/search-data", operationId: "searchData" },
  { method: "GET", path: "/servers/{server_id}/statistics", operationId: "getStats" },
  { method: "GET", path: "/servers/{server_id}/tsigkeys", operationId: "listTSIGKeys" },
  { method: "POST", path: "/servers/{server_id}/tsigkeys", operationId: "createTSIGKey" },
  { method: "DELETE", path: "/servers/{server_id}/tsigkeys/{tsigkey_id}", operationId: "deleteTSIGKey" },
  { method: "GET", path: "/servers/{server_id}/tsigkeys/{tsigkey_id}", operationId: "getTSIGKey" },
  { method: "PUT", path: "/servers/{server_id}/tsigkeys/{tsigkey_id}", operationId: "putTSIGKey" },
  { method: "GET", path: "/servers/{server_id}/zones", operationId: "listZones" },
  { method: "POST", path: "/servers/{server_id}/zones", operationId: "createZone" },
  { method: "DELETE", path: "/servers/{server_id}/zones/{zone_id}", operationId: "deleteZone" },
  { method: "GET", path: "/servers/{server_id}/zones/{zone_id}", operationId: "listZone" },
  { method: "PATCH", path: "/servers/{server_id}/zones/{zone_id}", operationId: "patchZone" },
  { method: "PUT", path: "/servers/{server_id}/zones/{zone_id}", operationId: "putZone" },
  { method: "PUT", path: "/servers/{server_id}/zones/{zone_id}/axfr-retrieve", operationId: "axfrRetrieveZone" },
  { method: "GET", path: "/servers/{server_id}/zones/{zone_id}/cryptokeys", operationId: "listCryptokeys" },
  { method: "POST", path: "/servers/{server_id}/zones/{zone_id}/cryptokeys", operationId: "createCryptokey" },
  {
    method: "DELETE",
    path: "/servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}",
    operationId: "deleteCryptokey",
  },
  {
    method: "GET",
    path: "/servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}",
    operationId: "getCryptokey",
  },
  {
    method: "PUT",
    path: "/servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}",
    operationId: "modifyCryptokey",
  },
  { method: "GET", path: "/servers/{server_id}/zones/{zone_id}/export", operationId: "axfrExportZone" },
  { method: "GET", path: "/servers/{server_id}/zones/{zone_id}/metadata", operationId: "listMetadata" },
  { method: "POST", path: "/servers/{server_id}/zones/{zone_id}/metadata", operationId: "createMetadata" },
  {
    method: "DELETE",
    path: "/servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}",
    operationId: "deleteMetadata",
  },
  {
    method: "GET",
    path: "/servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}",
    operationId: "getMetadata",
  },
  {
    method: "PUT",
    path: "/servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}",
    operationId: "modifyMetadata",
  },
  { method: "PUT", path: "/servers/{server_id}/zones/{zone_id}/notify", operationId: "notifyZone" },
  { method: "PUT", path: "/servers/{server_id}/zones/{zone_id}/rectify", operationId: "rectifyZone" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A PowerDNS server object. */
export interface Server {
  id?: string;
  type?: string;
  daemon_type?: string;
  version?: string;
  url?: string;
  config_url?: string;
  zones_url?: string;
}

/** A comment attached to an RRSet. */
export interface Comment {
  account?: string;
  content?: string;
  modified_at?: number;
}

/** A single DNS record entry. */
export interface DnsRecord {
  content: string;
  disabled?: boolean;
}

/** A resource record set. */
export interface RRSet {
  name: string;
  type: string;
  ttl: number;
  changetype: string;
  records: DnsRecord[];
  comments?: Comment[];
}

/** An authoritative DNS zone. */
export interface Zone {
  id?: string;
  name?: string;
  type?: string;
  url?: string;
  kind?: "Native" | "Master" | "Slave";
  account?: string;
  api_rectify?: boolean;
  dnssec?: boolean;
  edited_serial?: number;
  master_tsig_key_ids?: string[];
  slave_tsig_key_ids?: string[];
  masters?: string[];
  nameservers?: string[];
  notified_serial?: number;
  nsec3narrow?: boolean;
  nsec3param?: string;
  presigned?: boolean;
  rrsets?: RRSet[];
  serial?: number;
  soa_edit?: string;
  soa_edit_api?: string;
  zone?: string;
}

/** A DNSSEC cryptographic key. */
export interface Cryptokey {
  id?: number;
  type?: string;
  active?: boolean;
  algorithm?: string;
  bits?: number;
  dnskey?: string;
  ds?: string[];
  keytype?: "ksk" | "zsk" | "csk";
  privatekey?: string;
  published?: boolean;
}

/** Zone metadata entry. */
export interface Metadata {
  kind?: string;
  metadata?: string[];
}

/** A TSIG key used to authenticate NOTIFY, AXFR and DNS UPDATE. */
export interface TSIGKey {
  algorithm?: string;
  id?: string;
  key?: string;
  name?: string;
  type?: string;
}

/** A server configuration setting. */
export interface ConfigSetting {
  name?: string;
  type?: string;
  value?: string;
}

/** A plain statistic value. */
export interface StatisticItem {
  name?: string;
  type?: string;
  value?: string;
}

/** A named statistic value. */
export interface SimpleStatisticItem {
  name?: string;
  value?: string;
}

/** A statistic holding a map of named values. */
export interface MapStatisticItem {
  name?: string;
  type?: string;
  value?: SimpleStatisticItem[];
}

/** A statistic holding ring-buffer values. */
export interface RingStatisticItem {
  name?: string;
  type?: string;
  size?: number;
  value?: SimpleStatisticItem[];
}

/** Any statistic shape returned by `GET /servers/{server_id}/statistics`. */
export type Statistic = StatisticItem | MapStatisticItem | RingStatisticItem;

/** One search hit. */
export interface SearchResult {
  content?: string;
  disabled?: boolean;
  name?: string;
  object_type?: string;
  ttl?: number;
  type?: string;
  zone?: string;
  zone_id?: string;
}

/** Search results list. */
export type SearchResults = SearchResult[];

/** Result of flushing a cache entry. */
export interface CacheFlushResult {
  count?: number;
  result?: string;
}

/** Error payload returned by the server. */
export interface ErrorBody {
  error: string;
  errors?: string[];
}

/** Constructor options for {@link PowerDnsClient}. */
export interface ClientOptions {
  /** API root, defaults to `http://localhost:8081/api/v1` (the document's server URL). */
  baseUrl?: string;
  /** API key sent in the `X-API-Key` header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "http://localhost:8081/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || raw === "." || raw === "..") {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/** Typed client for the PowerDNS Authoritative HTTP API. */
export class PowerDnsClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    for (const part of relative.split("/")) {
      if (part === "." || part === "..") {
        throw new Error(`Path traversal blocked: ${path}`);
      }
    }
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /servers` — list all servers. */
  listServers(options: RequestOptions = {}): Promise<Server[]> {
    return this.request<Server[]>("GET", "/servers", undefined, undefined, options);
  }

  /** `GET /servers/{server_id}` — list a server. */
  listServer(serverId: string, options: RequestOptions = {}): Promise<Server> {
    return this.request<Server>("GET", `/servers/${segment(serverId)}`, undefined, undefined, options);
  }

  /** `PUT /servers/{server_id}/cache/flush` — flush a cache entry by name. */
  cacheFlushByName(serverId: string, domain: string, options: RequestOptions = {}): Promise<CacheFlushResult> {
    return this.request<CacheFlushResult>(
      "PUT",
      `/servers/${segment(serverId)}/cache/flush`,
      { domain },
      undefined,
      options
    );
  }

  /** `GET /servers/{server_id}/config` — all configuration settings. */
  getConfig(serverId: string, options: RequestOptions = {}): Promise<ConfigSetting[]> {
    return this.request<ConfigSetting[]>("GET", `/servers/${segment(serverId)}/config`, undefined, undefined, options);
  }

  /** `GET /servers/{server_id}/config/{config_setting_name}` — one configuration setting. */
  getConfigSetting(
    serverId: string,
    configSettingName: string,
    options: RequestOptions = {}
  ): Promise<ConfigSetting> {
    return this.request<ConfigSetting>(
      "GET",
      `/servers/${segment(serverId)}/config/${segment(configSettingName)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /servers/{server_id}/search-data` — search zones, records and comments. */
  searchData(
    serverId: string,
    params: { q: string; max: number; object_type?: string },
    options: RequestOptions = {}
  ): Promise<SearchResults> {
    return this.request<SearchResults>(
      "GET",
      `/servers/${segment(serverId)}/search-data`,
      { q: params.q, max: params.max, object_type: params.object_type },
      undefined,
      options
    );
  }

  /** `GET /servers/{server_id}/statistics` — query internal statistics. */
  getStats(
    serverId: string,
    params: { statistic?: string; includerings?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Statistic[]> {
    return this.request<Statistic[]>(
      "GET",
      `/servers/${segment(serverId)}/statistics`,
      { statistic: params.statistic, includerings: params.includerings },
      undefined,
      options
    );
  }

  /** `GET /servers/{server_id}/tsigkeys` — list TSIG keys without their material. */
  listTSIGKeys(serverId: string, options: RequestOptions = {}): Promise<TSIGKey[]> {
    return this.request<TSIGKey[]>(
      "GET",
      `/servers/${segment(serverId)}/tsigkeys`,
      undefined,
      undefined,
      options
    );
  }

  /** `POST /servers/{server_id}/tsigkeys` — add a TSIG key. */
  createTSIGKey(serverId: string, key: TSIGKey, options: RequestOptions = {}): Promise<TSIGKey> {
    return this.request<TSIGKey>("POST", `/servers/${segment(serverId)}/tsigkeys`, undefined, key, options);
  }

  /** `DELETE /servers/{server_id}/tsigkeys/{tsigkey_id}` — delete a TSIG key. */
  deleteTSIGKey(serverId: string, tsigkeyId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/servers/${segment(serverId)}/tsigkeys/${segment(tsigkeyId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /servers/{server_id}/tsigkeys/{tsigkey_id}` — get a TSIG key including its material. */
  getTSIGKey(serverId: string, tsigkeyId: string, options: RequestOptions = {}): Promise<TSIGKey> {
    return this.request<TSIGKey>(
      "GET",
      `/servers/${segment(serverId)}/tsigkeys/${segment(tsigkeyId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /servers/{server_id}/tsigkeys/{tsigkey_id}` — change a TSIG key. */
  putTSIGKey(
    serverId: string,
    tsigkeyId: string,
    key: TSIGKey,
    options: RequestOptions = {}
  ): Promise<TSIGKey> {
    return this.request<TSIGKey>(
      "PUT",
      `/servers/${segment(serverId)}/tsigkeys/${segment(tsigkeyId)}`,
      undefined,
      key,
      options
    );
  }

  /** `GET /servers/{server_id}/zones` — list all zones in a server. */
  listZones(
    serverId: string,
    params: { zone?: string; dnssec?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Zone[]> {
    return this.request<Zone[]>(
      "GET",
      `/servers/${segment(serverId)}/zones`,
      { zone: params.zone, dnssec: params.dnssec },
      undefined,
      options
    );
  }

  /** `POST /servers/{server_id}/zones` — create a new domain. */
  createZone(
    serverId: string,
    zone: Zone,
    params: { rrsets?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Zone> {
    return this.request<Zone>(
      "POST",
      `/servers/${segment(serverId)}/zones`,
      { rrsets: params.rrsets },
      zone,
      options
    );
  }

  /** `DELETE /servers/{server_id}/zones/{zone_id}` — delete a zone with its rrsets and metadata. */
  deleteZone(serverId: string, zoneId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /servers/{server_id}/zones/{zone_id}` — one zone managed by a server. */
  listZone(
    serverId: string,
    zoneId: string,
    params: { rrsets?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<Zone> {
    return this.request<Zone>(
      "GET",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}`,
      { rrsets: params.rrsets },
      undefined,
      options
    );
  }

  /** `PATCH /servers/{server_id}/zones/{zone_id}` — create, modify or delete RRsets. */
  patchZone(serverId: string, zoneId: string, zone: Zone, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "PATCH",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}`,
      undefined,
      zone,
      options
    );
  }

  /** `PUT /servers/{server_id}/zones/{zone_id}` — modify basic zone data. */
  putZone(serverId: string, zoneId: string, zone: Zone, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "PUT",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}`,
      undefined,
      zone,
      options
    );
  }

  /** `PUT /servers/{server_id}/zones/{zone_id}/axfr-retrieve` — retrieve a slave zone from its master. */
  axfrRetrieveZone(serverId: string, zoneId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "PUT",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/axfr-retrieve`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /servers/{server_id}/zones/{zone_id}/cryptokeys` — list crypto keys without private keys. */
  listCryptokeys(serverId: string, zoneId: string, options: RequestOptions = {}): Promise<Cryptokey[]> {
    return this.request<Cryptokey[]>(
      "GET",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/cryptokeys`,
      undefined,
      undefined,
      options
    );
  }

  /** `POST /servers/{server_id}/zones/{zone_id}/cryptokeys` — create a crypto key. */
  createCryptokey(
    serverId: string,
    zoneId: string,
    key: Cryptokey,
    options: RequestOptions = {}
  ): Promise<Cryptokey> {
    return this.request<Cryptokey>(
      "POST",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/cryptokeys`,
      undefined,
      key,
      options
    );
  }

  /** `DELETE /servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}` — delete a crypto key. */
  deleteCryptokey(
    serverId: string,
    zoneId: string,
    cryptokeyId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/cryptokeys/${segment(cryptokeyId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}` — full crypto key data. */
  getCryptokey(
    serverId: string,
    zoneId: string,
    cryptokeyId: string,
    options: RequestOptions = {}
  ): Promise<Cryptokey> {
    return this.request<Cryptokey>(
      "GET",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/cryptokeys/${segment(cryptokeyId)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}` — (de)activate a key. */
  modifyCryptokey(
    serverId: string,
    zoneId: string,
    cryptokeyId: string,
    key: Cryptokey,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/cryptokeys/${segment(cryptokeyId)}`,
      undefined,
      key,
      options
    );
  }

  /** `GET /servers/{server_id}/zones/{zone_id}/export` — the zone in AXFR format (plain text). */
  axfrExportZone(serverId: string, zoneId: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/export`,
      undefined,
      undefined,
      options,
      true
    );
  }

  /** `GET /servers/{server_id}/zones/{zone_id}/metadata` — all metadata of a zone. */
  listMetadata(serverId: string, zoneId: string, options: RequestOptions = {}): Promise<Metadata[]> {
    return this.request<Metadata[]>(
      "GET",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/metadata`,
      undefined,
      undefined,
      options
    );
  }

  /** `POST /servers/{server_id}/zones/{zone_id}/metadata` — create metadata entries. */
  createMetadata(serverId: string, zoneId: string, metadata: Metadata, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/metadata`,
      undefined,
      metadata,
      options
    );
  }

  /** `DELETE /servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}` — delete one kind of metadata. */
  deleteMetadata(
    serverId: string,
    zoneId: string,
    metadataKind: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/metadata/${segment(metadataKind)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}` — one kind of metadata. */
  getMetadata(
    serverId: string,
    zoneId: string,
    metadataKind: string,
    options: RequestOptions = {}
  ): Promise<Metadata> {
    return this.request<Metadata>(
      "GET",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/metadata/${segment(metadataKind)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /servers/{server_id}/zones/{zone_id}/metadata/{metadata_kind}` — replace one kind of metadata. */
  modifyMetadata(
    serverId: string,
    zoneId: string,
    metadataKind: string,
    metadata: Metadata,
    options: RequestOptions = {}
  ): Promise<Metadata> {
    return this.request<Metadata>(
      "PUT",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/metadata/${segment(metadataKind)}`,
      undefined,
      metadata,
      options
    );
  }

  /** `PUT /servers/{server_id}/zones/{zone_id}/notify` — send a DNS NOTIFY to all slaves. */
  notifyZone(serverId: string, zoneId: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "PUT",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/notify`,
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /servers/{server_id}/zones/{zone_id}/rectify` — rectify the zone data. */
  rectifyZone(serverId: string, zoneId: string, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "PUT",
      `/servers/${segment(serverId)}/zones/${segment(zoneId)}/rectify`,
      undefined,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions,
    raw = false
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
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("X-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok && raw) {
          return text as T;
        }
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

/** Convenience factory mirroring `new PowerDnsClient(options)`. */
export function createClient(options: ClientOptions = {}): PowerDnsClient {
  return new PowerDnsClient(options);
}
