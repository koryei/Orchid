/**
 * Zero-dependency TypeScript SDK for the ThreatJammer.com User API
 * (`apisguru-apis-threatjammer.com-1.2.27-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  assertSafePath,
  encodePathParam,
  redactToken,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizeQuery,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Every `(METHOD, path)` pair of the OpenAPI document, one route per line.
 * Kept as a single string so the manifest costs a few hundred gzipped bytes
 * instead of ~97 object literals.
 */
const ROUTES = `POST /v1/allowlist/private
GET /v1/allowlist/private/all
GET /v1/allowlist/private/all/{resource_type}
GET /v1/allowlist/private/ip/{address}
DELETE /v1/allowlist/private/{allowlist_id}
GET /v1/allowlist/private/{allowlist_id}
PUT /v1/allowlist/private/{allowlist_id}
DELETE /v1/allowlist/private/{allowlist_id}/content
GET /v1/allowlist/private/{allowlist_id}/content
PUT /v1/allowlist/private/{allowlist_id}/content
PUT /v1/allowlist/private/{allowlist_id}/origin
GET /v1/allowlist/public/all
GET /v1/allowlist/public/all/{resource_type}
GET /v1/allowlist/public/ip/{address}
GET /v1/allowlist/public/owned
GET /v1/allowlist/public/owned/{resource_type}
DELETE /v1/allowlist/public/{allowlist_id}
GET /v1/allowlist/public/{allowlist_id}
PUT /v1/allowlist/public/{allowlist_id}
PUT /v1/allowlist/public/{allowlist_id}/origin
GET /v1/asn/ip/{ip_address}
POST /v1/asn/prefix
GET /v1/asn/registry/all
GET /v1/asn/registry/{code}
GET /v1/asn/status/all
GET /v1/asn/status/{code}
GET /v1/asn/{number}
GET /v1/asn/{number}/prefixes
POST /v1/assess/ip
POST /v1/assess/ip/csv
GET /v1/assess/ip/{ip_address}
GET /v1/datacenter/ip/{ip_address}
POST /v1/datacenter/prefix
GET /v1/datacenter/{datacenter_id}
GET /v1/datacenter/{datacenter_id}/prefixes
GET /v1/dataset/ip
GET /v1/dataset/ip/{name}
POST /v1/denylist/private
GET /v1/denylist/private/all
GET /v1/denylist/private/all/{resource_type}
GET /v1/denylist/private/ip/{address}
DELETE /v1/denylist/private/{denylist_id}
GET /v1/denylist/private/{denylist_id}
PUT /v1/denylist/private/{denylist_id}
DELETE /v1/denylist/private/{denylist_id}/content
GET /v1/denylist/private/{denylist_id}/content
PUT /v1/denylist/private/{denylist_id}/content
PUT /v1/denylist/private/{denylist_id}/origin
GET /v1/denylist/public/all
GET /v1/denylist/public/all/{resource_type}
GET /v1/denylist/public/ip/{address}
GET /v1/denylist/public/owned
GET /v1/denylist/public/owned/{resource_type}
DELETE /v1/denylist/public/{denylist_id}
GET /v1/denylist/public/{denylist_id}
PUT /v1/denylist/public/{denylist_id}
PUT /v1/denylist/public/{denylist_id}/origin
GET /v1/denylist/reported/ip
DELETE /v1/denylist/reported/ip/all
DELETE /v1/denylist/reported/ip/{ip_address}
GET /v1/denylist/reported/ip/{ip_address}
POST /v1/geo
POST /v1/geo/csv
GET /v1/geo/{ip_address}
GET /v1/log/ip/id/{logchange_id}
GET /v1/log/ip/{ip_address}
GET /v1/origin
PUT /v1/origin
GET /v1/origin/addresses
GET /v1/origin/all
GET /v1/origin/client/analysis
GET /v1/origin/cookies
GET /v1/origin/scripts
POST /v1/origin/status
PUT /v1/origin/status
GET /v1/origin/status/detail/{status_id}
GET /v1/origin/status/details
GET /v1/origin/traffic/analysis
DELETE /v1/origin_token
POST /v1/origin_token
GET /v1/origin_token/all
PUT /v1/origin_token/disable
PUT /v1/origin_token/enable
POST /v1/origin_token/new
GET /v1/source/ip
GET /v1/source/ip/{source}
GET /v1/source/ip/{source}/range/{time_range}
GET /v1/token
GET /v1/token/activity
POST /v1/ua
POST /v1/ua/csv
GET /v1/ua/device/{code}
GET /v1/ua/family/{code}
GET /v1/ua/os/{code}
GET /v1/ua/type/{code}
GET /v1/ua/vendor/{code}
GET /v1/ua/{user_agent_urlencoded}`;

/** Stable, deterministic operation id derived from the route itself. */
function operationIdOf(method: string, path: string): string {
  return `${method.toLowerCase()}${path.replace(/[^a-z0-9]+/gi, "_")}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.split("\n").map((line: string): EndpointSpec => {
  const gap = line.indexOf(" ");
  const method = line.slice(0, gap);
  const path = line.slice(gap + 1);
  return { method, path, operationId: operationIdOf(method, path) };
});

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object with arbitrary but safe values. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional ThreatJammer API host. */
  baseUrl?: string;
  /** Optional bearer token sent in the `Authorization` header. */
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

/** Low-level request description accepted by {@link OrchidClient.request}. */
export interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly form?: FormData;
  readonly headers?: Record<string, string>;
}

/** Pagination parameters shared by every paged endpoint. */
export interface PageParams {
  page?: number;
  pageSize?: number;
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

const DEFAULT_BASE_URL = "https://dublin.api.threatjammer.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(path: string, params: Record<string, string | number> | undefined): string {
  return path.replace(/\{([^}]+)\}/g, (match: string, key: string): string => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key} (${match})`);
    }
    return encodePathParam(key, value);
  });
}

function pageQuery(params: PageParams): Record<string, QueryValue> {
  return { page: params.page, page_size: params.pageSize };
}

/**
 * Typed client for the ThreatJammer.com User API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.THREATJAMMER_KEY });
 * const token = await client.queryTokenInfo();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    if (options.apiKey !== undefined) {
      sanitizeHeaderValue(options.apiKey);
    }
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const url = new URL(`${this.baseUrl}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const safeQuery = query ?? {};
    sanitizeQuery(safeQuery);
    for (const [key, value] of Object.entries(safeQuery)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation described by {@link RequestSpec}. */
  async request<T>(spec: RequestSpec, options: RequestOptions = {}): Promise<T> {
    const path = fillPath(spec.path, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const method = spec.method.toUpperCase();

    const headers = new Headers();
    let payload: string | FormData | undefined;
    if (spec.form !== undefined) {
      payload = spec.form;
    } else if (spec.body !== undefined) {
      payload = JSON.stringify(sanitizeJson(spec.body));
      headers.set("Content-Type", "application/json");
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const attemptHeaders = new Headers(headers);
        for (const [key, value] of Object.entries({ ...this.headers, ...spec.headers })) {
          attemptHeaders.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        attemptHeaders.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          attemptHeaders.set("Authorization", sanitizeHeaderValue(`Bearer ${this.apiKey}`));
        }

        const init: RequestInit = { method, headers: attemptHeaders, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (!RETRYABLE_STATUS.has(response.status) || attempt >= this.maxRetries) {
          throw new ApiError(
            redactToken(`HTTP ${response.status} for ${method} ${path}`, this.apiKey),
            response.status,
            parsed
          );
        }
        await sleep(this.retryDelay(response, attempt));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw new Error(redactToken(error instanceof Error ? error.message : String(error), this.apiKey));
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** Dispatch one route, merging any path/query/body extras into the spec. */
  private op<T>(method: string, path: string, options: RequestOptions, extra: Partial<RequestSpec> = {}): Promise<T> {
    return this.request<T>({ method, path, ...extra }, options);
  }

  /** `POST /v1/allowlist/private` */
  createPrivateAllowlist(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/allowlist/private", options, { body });
  }

  /** `GET /v1/allowlist/private/all` */
  getAllPrivateAllowlists(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/private/all", options);
  }

  /** `GET /v1/allowlist/private/all/{resource_type}` */
  getAllPrivateAllowlistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/private/all/{resource_type}", options, { pathParams: { resource_type: resourceType } });
  }

  /** `GET /v1/allowlist/private/ip/{address}` */
  queryPrivateAllowlistsByIp(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/private/ip/{address}", options, { pathParams: { address } });
  }

  /** `DELETE /v1/allowlist/private/{allowlist_id}` */
  deletePrivateAllowlist(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/v1/allowlist/private/{allowlist_id}", options, { pathParams: { allowlist_id: allowlistId } });
  }

  /** `GET /v1/allowlist/private/{allowlist_id}` */
  getPrivateAllowlist(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/private/{allowlist_id}", options, { pathParams: { allowlist_id: allowlistId } });
  }

  /** `PUT /v1/allowlist/private/{allowlist_id}` */
  updatePrivateAllowlist(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/allowlist/private/{allowlist_id}", options, {
      pathParams: { allowlist_id: allowlistId },
      body,
    });
  }

  /** `DELETE /v1/allowlist/private/{allowlist_id}/content` */
  deletePrivateAllowlistContent(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/v1/allowlist/private/{allowlist_id}/content", options, {
      pathParams: { allowlist_id: allowlistId },
    });
  }

  /** `GET /v1/allowlist/private/{allowlist_id}/content` */
  getPrivateAllowlistContent(allowlistId: string, params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/private/{allowlist_id}/content", options, {
      pathParams: { allowlist_id: allowlistId },
      query: pageQuery(params),
    });
  }

  /** `PUT /v1/allowlist/private/{allowlist_id}/content` */
  updatePrivateAllowlistContent(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/allowlist/private/{allowlist_id}/content", options, {
      pathParams: { allowlist_id: allowlistId },
      body,
    });
  }

  /** `PUT /v1/allowlist/private/{allowlist_id}/origin` */
  changePrivateAllowlistOriginStatus(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/allowlist/private/{allowlist_id}/origin", options, {
      pathParams: { allowlist_id: allowlistId },
      body,
    });
  }

  /** `GET /v1/allowlist/public/all` */
  getAllPublicAllowlists(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/public/all", options);
  }

  /** `GET /v1/allowlist/public/all/{resource_type}` */
  getAllPublicAllowlistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/public/all/{resource_type}", options, { pathParams: { resource_type: resourceType } });
  }

  /** `GET /v1/allowlist/public/ip/{address}` */
  queryPublicAllowlistsByIp(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/public/ip/{address}", options, { pathParams: { address } });
  }

  /** `GET /v1/allowlist/public/owned` */
  getOwnedPublicAllowlists(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/public/owned", options);
  }

  /** `GET /v1/allowlist/public/owned/{resource_type}` */
  getOwnedPublicAllowlistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/public/owned/{resource_type}", options, { pathParams: { resource_type: resourceType } });
  }

  /** `DELETE /v1/allowlist/public/{allowlist_id}` */
  deletePublicAllowlist(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/v1/allowlist/public/{allowlist_id}", options, { pathParams: { allowlist_id: allowlistId } });
  }

  /** `GET /v1/allowlist/public/{allowlist_id}` */
  getPublicAllowlist(allowlistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/allowlist/public/{allowlist_id}", options, { pathParams: { allowlist_id: allowlistId } });
  }

  /** `PUT /v1/allowlist/public/{allowlist_id}` */
  changePublicAllowlistStatus(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/allowlist/public/{allowlist_id}", options, {
      pathParams: { allowlist_id: allowlistId },
      body,
    });
  }

  /** `PUT /v1/allowlist/public/{allowlist_id}/origin` */
  changePublicAllowlistOriginStatus(allowlistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/allowlist/public/{allowlist_id}/origin", options, {
      pathParams: { allowlist_id: allowlistId },
      body,
    });
  }

  /** `GET /v1/asn/ip/{ip_address}` */
  queryAsnByIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/asn/ip/{ip_address}", options, { pathParams: { ip_address: ipAddress } });
  }

  /** `POST /v1/asn/prefix` */
  queryAsnPrefix(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/asn/prefix", options, { body });
  }

  /** `GET /v1/asn/registry/all` */
  queryAsnRegistries(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/asn/registry/all", options);
  }

  /** `GET /v1/asn/registry/{code}` */
  queryAsnRegistry(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/asn/registry/{code}", options, { pathParams: { code } });
  }

  /** `GET /v1/asn/status/all` */
  queryAsnStatuses(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/asn/status/all", options);
  }

  /** `GET /v1/asn/status/{code}` */
  queryAsnStatus(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/asn/status/{code}", options, { pathParams: { code } });
  }

  /** `GET /v1/asn/{number}` */
  queryAsn(number: number, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/asn/{number}", options, { pathParams: { number } });
  }

  /** `GET /v1/asn/{number}/prefixes` */
  queryAsnPrefixes(number: number, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/asn/{number}/prefixes", options, { pathParams: { number } });
  }

  /** `POST /v1/assess/ip` */
  assessIpSet(addresses: readonly string[], options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/assess/ip", options, { body: addresses });
  }

  /** `POST /v1/assess/ip/csv` */
  assessIpSetCsv(csvFile: Blob, strictParse?: boolean, options: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    form.set("csv_file", csvFile);
    return this.op("POST", "/v1/assess/ip/csv", options, { query: { strict_parse: strictParse }, form });
  }

  /** `GET /v1/assess/ip/{ip_address}` */
  assessIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/assess/ip/{ip_address}", options, { pathParams: { ip_address: ipAddress } });
  }

  /** `GET /v1/datacenter/ip/{ip_address}` */
  queryDatacenterByIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/datacenter/ip/{ip_address}", options, { pathParams: { ip_address: ipAddress } });
  }

  /** `POST /v1/datacenter/prefix` */
  queryDatacenterPrefix(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/datacenter/prefix", options, { body });
  }

  /** `GET /v1/datacenter/{datacenter_id}` */
  queryDatacenter(datacenterId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/datacenter/{datacenter_id}", options, { pathParams: { datacenter_id: datacenterId } });
  }

  /** `GET /v1/datacenter/{datacenter_id}/prefixes` */
  queryDatacenterPrefixes(datacenterId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/datacenter/{datacenter_id}/prefixes", options, { pathParams: { datacenter_id: datacenterId } });
  }

  /** `GET /v1/dataset/ip` */
  queryDatasets(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/dataset/ip", options);
  }

  /** `GET /v1/dataset/ip/{name}` */
  queryDataset(name: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/dataset/ip/{name}", options, { pathParams: { name } });
  }

  /** `POST /v1/denylist/private` */
  createPrivateDenylist(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/denylist/private", options, { body });
  }

  /** `GET /v1/denylist/private/all` */
  getAllPrivateDenylists(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/private/all", options);
  }

  /** `GET /v1/denylist/private/all/{resource_type}` */
  getAllPrivateDenylistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/private/all/{resource_type}", options, { pathParams: { resource_type: resourceType } });
  }

  /** `GET /v1/denylist/private/ip/{address}` */
  queryPrivateDenylistsByIp(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/private/ip/{address}", options, { pathParams: { address } });
  }

  /** `DELETE /v1/denylist/private/{denylist_id}` */
  deletePrivateDenylist(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/v1/denylist/private/{denylist_id}", options, { pathParams: { denylist_id: denylistId } });
  }

  /** `GET /v1/denylist/private/{denylist_id}` */
  getPrivateDenylist(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/private/{denylist_id}", options, { pathParams: { denylist_id: denylistId } });
  }

  /** `PUT /v1/denylist/private/{denylist_id}` */
  updatePrivateDenylist(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/denylist/private/{denylist_id}", options, {
      pathParams: { denylist_id: denylistId },
      body,
    });
  }

  /** `DELETE /v1/denylist/private/{denylist_id}/content` */
  deletePrivateDenylistContent(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/v1/denylist/private/{denylist_id}/content", options, {
      pathParams: { denylist_id: denylistId },
    });
  }

  /** `GET /v1/denylist/private/{denylist_id}/content` */
  getPrivateDenylistContent(denylistId: string, params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/private/{denylist_id}/content", options, {
      pathParams: { denylist_id: denylistId },
      query: pageQuery(params),
    });
  }

  /** `PUT /v1/denylist/private/{denylist_id}/content` */
  updatePrivateDenylistContent(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/denylist/private/{denylist_id}/content", options, {
      pathParams: { denylist_id: denylistId },
      body,
    });
  }

  /** `PUT /v1/denylist/private/{denylist_id}/origin` */
  changePrivateDenylistOriginStatus(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/denylist/private/{denylist_id}/origin", options, {
      pathParams: { denylist_id: denylistId },
      body,
    });
  }

  /** `GET /v1/denylist/public/all` */
  getAllPublicDenylists(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/public/all", options);
  }

  /** `GET /v1/denylist/public/all/{resource_type}` */
  getAllPublicDenylistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/public/all/{resource_type}", options, { pathParams: { resource_type: resourceType } });
  }

  /** `GET /v1/denylist/public/ip/{address}` */
  queryPublicDenylistsByIp(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/public/ip/{address}", options, { pathParams: { address } });
  }

  /** `GET /v1/denylist/public/owned` */
  getOwnedPublicDenylists(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/public/owned", options);
  }

  /** `GET /v1/denylist/public/owned/{resource_type}` */
  getOwnedPublicDenylistsByResourceType(resourceType: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/public/owned/{resource_type}", options, { pathParams: { resource_type: resourceType } });
  }

  /** `DELETE /v1/denylist/public/{denylist_id}` */
  deletePublicDenylist(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/v1/denylist/public/{denylist_id}", options, { pathParams: { denylist_id: denylistId } });
  }

  /** `GET /v1/denylist/public/{denylist_id}` */
  getPublicDenylist(denylistId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/public/{denylist_id}", options, { pathParams: { denylist_id: denylistId } });
  }

  /** `PUT /v1/denylist/public/{denylist_id}` */
  changePublicDenylistStatus(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/denylist/public/{denylist_id}", options, {
      pathParams: { denylist_id: denylistId },
      body,
    });
  }

  /** `PUT /v1/denylist/public/{denylist_id}/origin` */
  changePublicDenylistOriginStatus(denylistId: string, body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/denylist/public/{denylist_id}/origin", options, {
      pathParams: { denylist_id: denylistId },
      body,
    });
  }

  /** `GET /v1/denylist/reported/ip` */
  queryReportedIps(params: ReportedIpParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/reported/ip", options, {
      query: {
        dataset: params.dataset,
        reported_before: params.reportedBefore,
        reported_after: params.reportedAfter,
        expires_before: params.expiresBefore,
        expires_after: params.expiresAfter,
        greater_than: params.greaterThan,
        less_than: params.lessThan,
        ip_protocol_version: params.ipProtocolVersion,
        output_format: params.outputFormat,
      },
    });
  }

  /** `DELETE /v1/denylist/reported/ip/all` */
  deleteAllReportedIps(options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/v1/denylist/reported/ip/all", options);
  }

  /** `DELETE /v1/denylist/reported/ip/{ip_address}` */
  deleteReportedIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/v1/denylist/reported/ip/{ip_address}", options, { pathParams: { ip_address: ipAddress } });
  }

  /** `GET /v1/denylist/reported/ip/{ip_address}` */
  getReportedIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/denylist/reported/ip/{ip_address}", options, { pathParams: { ip_address: ipAddress } });
  }

  /** `POST /v1/geo` */
  geolocateIpSet(addresses: readonly string[], options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/geo", options, { body: addresses });
  }

  /** `POST /v1/geo/csv` */
  geolocateIpSetCsv(csvFile: Blob, strictParse?: boolean, options: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    form.set("csv_file", csvFile);
    return this.op("POST", "/v1/geo/csv", options, { query: { strict_parse: strictParse }, form });
  }

  /** `GET /v1/geo/{ip_address}` */
  geolocateIp(ipAddress: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/geo/{ip_address}", options, { pathParams: { ip_address: ipAddress } });
  }

  /** `GET /v1/log/ip/id/{logchange_id}` */
  getIpLogById(logchangeId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/log/ip/id/{logchange_id}", options, { pathParams: { logchange_id: logchangeId } });
  }

  /** `GET /v1/log/ip/{ip_address}` */
  getIpLogs(ipAddress: string, params: IpLogParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/log/ip/{ip_address}", options, {
      pathParams: { ip_address: ipAddress },
      query: { dataset: params.dataset, logged_after: params.loggedAfter },
    });
  }

  /** `GET /v1/origin` */
  getOrigin(query: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin", options, { query: { query } });
  }

  /** `PUT /v1/origin` */
  updateOrigin(body: JsonObject, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/origin", options, { body });
  }

  /** `GET /v1/origin/addresses` */
  getOriginAddresses(query: string, params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin/addresses", options, { query: { query, ...pageQuery(params) } });
  }

  /** `GET /v1/origin/all` */
  getAllOrigins(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin/all", options);
  }

  /** `GET /v1/origin/client/analysis` */
  getOriginClientAnalysis(params: OriginAnalysisParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin/client/analysis", options, {
      query: {
        query: params.query,
        interval: params.interval,
        from_timestamp: params.fromTimestamp,
        to_timestamp: params.toTimestamp,
      },
    });
  }

  /** `GET /v1/origin/cookies` */
  getOriginCookies(query: string, params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin/cookies", options, { query: { query, ...pageQuery(params) } });
  }

  /** `GET /v1/origin/scripts` */
  getOriginScripts(query: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin/scripts", options, { query: { query } });
  }

  /** `POST /v1/origin/status` */
  queryOriginStatus(query: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/origin/status", options, { query: { query }, body });
  }

  /** `PUT /v1/origin/status` */
  updateOriginStatus(query: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/origin/status", options, { query: { query }, body });
  }

  /** `GET /v1/origin/status/detail/{status_id}` */
  getOriginStatusDetail(statusId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin/status/detail/{status_id}", options, { pathParams: { status_id: statusId } });
  }

  /** `GET /v1/origin/status/details` */
  getOriginStatusDetails(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin/status/details", options);
  }

  /** `GET /v1/origin/traffic/analysis` */
  getOriginTrafficAnalysis(params: OriginAnalysisParams, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin/traffic/analysis", options, {
      query: {
        query: params.query,
        interval: params.interval,
        from_timestamp: params.fromTimestamp,
        to_timestamp: params.toTimestamp,
      },
    });
  }

  /** `DELETE /v1/origin_token` */
  deleteOriginToken(originTokenId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("DELETE", "/v1/origin_token", options, { body: { origin_token_id: originTokenId } });
  }

  /** `POST /v1/origin_token` */
  getOriginTokenInfo(originTokenId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/origin_token", options, { body: { origin_token_id: originTokenId } });
  }

  /** `GET /v1/origin_token/all` */
  getAllOriginTokens(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/origin_token/all", options);
  }

  /** `PUT /v1/origin_token/disable` */
  disableOriginToken(originTokenId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/origin_token/disable", options, { body: { origin_token_id: originTokenId } });
  }

  /** `PUT /v1/origin_token/enable` */
  enableOriginToken(originTokenId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("PUT", "/v1/origin_token/enable", options, { body: { origin_token_id: originTokenId } });
  }

  /** `POST /v1/origin_token/new` */
  createOriginToken(origin: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/origin_token/new", options, { body: { origin } });
  }

  /** `GET /v1/source/ip` */
  getAllSources(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/source/ip", options);
  }

  /** `GET /v1/source/ip/{source}` */
  getSource(source: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/source/ip/{source}", options, { pathParams: { source } });
  }

  /** `GET /v1/source/ip/{source}/range/{time_range}` */
  getSourceTimeRange(source: string, timeRange: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/source/ip/{source}/range/{time_range}", options, {
      pathParams: { source, time_range: timeRange },
    });
  }

  /** `GET /v1/token` */
  queryTokenInfo(options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/token", options);
  }

  /** `GET /v1/token/activity` */
  queryTokenActivity(params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/token/activity", options, { query: pageQuery(params) });
  }

  /** `POST /v1/ua` */
  parseUserAgents(userAgents: readonly string[], options: RequestOptions = {}): Promise<unknown> {
    return this.op("POST", "/v1/ua", options, { body: userAgents });
  }

  /** `POST /v1/ua/csv` */
  parseUserAgentsCsv(csvFile: Blob, options: RequestOptions = {}): Promise<unknown> {
    const form = new FormData();
    form.set("csv_file", csvFile);
    return this.op("POST", "/v1/ua/csv", options, { form });
  }

  /** `GET /v1/ua/device/{code}` */
  getUserAgentDevice(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/ua/device/{code}", options, { pathParams: { code } });
  }

  /** `GET /v1/ua/family/{code}` */
  getUserAgentFamily(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/ua/family/{code}", options, { pathParams: { code } });
  }

  /** `GET /v1/ua/os/{code}` */
  getUserAgentOs(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/ua/os/{code}", options, { pathParams: { code } });
  }

  /** `GET /v1/ua/type/{code}` */
  getUserAgentType(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/ua/type/{code}", options, { pathParams: { code } });
  }

  /** `GET /v1/ua/vendor/{code}` */
  getUserAgentVendor(code: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/ua/vendor/{code}", options, { pathParams: { code } });
  }

  /** `GET /v1/ua/{user_agent_urlencoded}` */
  parseUserAgent(userAgentUrlencoded: string, options: RequestOptions = {}): Promise<unknown> {
    return this.op("GET", "/v1/ua/{user_agent_urlencoded}", options, {
      pathParams: { user_agent_urlencoded: userAgentUrlencoded },
    });
  }
}

/** Filters accepted by `GET /v1/denylist/reported/ip`. */
export interface ReportedIpParams {
  dataset?: string;
  reportedBefore?: number;
  reportedAfter?: number;
  expiresBefore?: number;
  expiresAfter?: number;
  greaterThan?: number;
  lessThan?: number;
  ipProtocolVersion?: "ALL" | "IPV4" | "IPV6";
  outputFormat?: "JSON" | "CSV" | "AWS-WAF";
}

/** Filters accepted by `GET /v1/log/ip/{ip_address}`. */
export interface IpLogParams {
  dataset?: string;
  loggedAfter?: number;
}

/** Filters accepted by the origin analysis endpoints. */
export interface OriginAnalysisParams {
  query: string;
  interval: "HOURLY";
  fromTimestamp: number;
  toTimestamp?: number;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
