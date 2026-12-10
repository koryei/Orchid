/**
 * Zero-dependency TypeScript SDK for the Google Service Networking API v1
 * (`apisguru-apis-googleapis.com-servicenetworking-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "servicenetworking.services.projects.global.networks.peeredDnsDomains.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "servicenetworking.services.projects.global.networks.dnsZones.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "servicenetworking.services.connections.patch" },
  { method: "POST", path: "/v1/{name}", operationId: "servicenetworking.services.connections.deleteConnection" },
  { method: "GET", path: "/v1/{name}/vpcServiceControls", operationId: "servicenetworking.services.projects.global.networks.getVpcServiceControls" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "servicenetworking.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/connections", operationId: "servicenetworking.services.connections.list" },
  { method: "POST", path: "/v1/{parent}/connections", operationId: "servicenetworking.services.connections.create" },
  { method: "POST", path: "/v1/{parent}/dnsRecordSets:add", operationId: "servicenetworking.services.dnsRecordSets.add" },
  { method: "GET", path: "/v1/{parent}/dnsRecordSets:get", operationId: "servicenetworking.services.dnsRecordSets.get" },
  { method: "GET", path: "/v1/{parent}/dnsRecordSets:list", operationId: "servicenetworking.services.dnsRecordSets.list" },
  { method: "POST", path: "/v1/{parent}/dnsRecordSets:remove", operationId: "servicenetworking.services.dnsRecordSets.remove" },
  { method: "POST", path: "/v1/{parent}/dnsRecordSets:update", operationId: "servicenetworking.services.dnsRecordSets.update" },
  { method: "POST", path: "/v1/{parent}/dnsZones:add", operationId: "servicenetworking.services.dnsZones.add" },
  { method: "GET", path: "/v1/{parent}/dnsZones:list", operationId: "servicenetworking.services.projects.global.networks.dnsZones.list" },
  { method: "POST", path: "/v1/{parent}/dnsZones:remove", operationId: "servicenetworking.services.dnsZones.remove" },
  { method: "GET", path: "/v1/{parent}/peeredDnsDomains", operationId: "servicenetworking.services.projects.global.networks.peeredDnsDomains.list" },
  { method: "POST", path: "/v1/{parent}/peeredDnsDomains", operationId: "servicenetworking.services.projects.global.networks.peeredDnsDomains.create" },
  { method: "POST", path: "/v1/{parent}/roles:add", operationId: "servicenetworking.services.roles.add" },
  { method: "POST", path: "/v1/{parent}:addSubnetwork", operationId: "servicenetworking.services.addSubnetwork" },
  { method: "PATCH", path: "/v1/{parent}:disableVpcServiceControls", operationId: "servicenetworking.services.disableVpcServiceControls" },
  { method: "PATCH", path: "/v1/{parent}:enableVpcServiceControls", operationId: "servicenetworking.services.enableVpcServiceControls" },
  { method: "POST", path: "/v1/{parent}:searchRange", operationId: "servicenetworking.services.searchRange" },
  { method: "PATCH", path: "/v1/{parent}:updateConsumerConfig", operationId: "servicenetworking.services.projects.global.networks.updateConsumerConfig" },
  { method: "POST", path: "/v1/{parent}:validate", operationId: "servicenetworking.services.validate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholders}` of an OpenAPI path template. */
export type PathParams = Readonly<Record<string, string>>;

/** JSON request payload accepted by operations with a request body. */
export type JsonBody = Readonly<Record<string, unknown>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Query parameters shared by every operation (Google common parameters). */
export interface CommonParams {
  dollarXgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Options for an endpoint addressed by the `{name}` path template. */
export interface NameOptions extends CommonParams, RequestOptions {
  name: string;
  includeUsedIpRanges?: boolean;
  pageSize?: number;
  pageToken?: string;
  force?: boolean;
  updateMask?: string;
}

/** Options for an endpoint addressed by the `{parent}` path template. */
export interface ParentOptions extends CommonParams, RequestOptions {
  parent: string;
  network?: string;
  consumerNetwork?: string;
  domain?: string;
  type?: string;
  zone?: string;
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

const DEFAULT_BASE_URL = "https://servicenetworking.googleapis.com";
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

/** Percent-encode a path parameter while keeping RFC 3986 reserved expansions intact. */
function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Fill `{placeholder}` tokens of a path template, rejecting missing values. */
export function expandPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

/** Map camelCase SDK fields onto the snake/camel query names of the OpenAPI document. */
function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Google Service Networking API v1.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const zones = await client.dnsZonesList({ parent: "services/servicenetworking.googleapis.com" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `DELETE /v1/{name}` — deletes a peered DNS domain. */
  async peeredDnsDomainsDelete(options: NameOptions): Promise<unknown> {
    return this.request("DELETE", "/v1/{name}", options);
  }

  /** `GET /v1/{name}` — retrieves the DNS zone pair for a network. */
  async dnsZonesGet(options: NameOptions): Promise<unknown> {
    return this.request("GET", "/v1/{name}", options, undefined, {
      includeUsedIpRanges: options.includeUsedIpRanges,
      pageSize: options.pageSize,
      pageToken: options.pageToken,
    });
  }

  /** `PATCH /v1/{name}` — updates the allocated ranges of a connection. */
  async connectionsPatch(options: NameOptions, body?: JsonBody): Promise<unknown> {
    return this.request("PATCH", "/v1/{name}", options, body, {
      force: options.force,
      updateMask: options.updateMask,
    });
  }

  /** `POST /v1/{name}` — deletes a private service access connection. */
  async connectionsDeleteConnection(options: NameOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{name}", options, body);
  }

  /** `GET /v1/{name}/vpcServiceControls` — reports the VPC Service Controls state. */
  async getVpcServiceControls(options: NameOptions): Promise<unknown> {
    return this.request("GET", "/v1/{name}/vpcServiceControls", options);
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async operationsCancel(options: NameOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{name}:cancel", options, body);
  }

  /** `GET /v1/{parent}/connections` — lists the private connections of a network. */
  async connectionsList(options: ParentOptions): Promise<unknown> {
    return this.request("GET", "/v1/{parent}/connections", options, undefined, {
      network: options.network,
    });
  }

  /** `POST /v1/{parent}/connections` — creates a private connection. */
  async connectionsCreate(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}/connections", options, body);
  }

  /** `POST /v1/{parent}/dnsRecordSets:add` — adds a DNS record set to a private zone. */
  async dnsRecordSetsAdd(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}/dnsRecordSets:add", options, body);
  }

  /** `GET /v1/{parent}/dnsRecordSets:get` — retrieves a DNS record set. */
  async dnsRecordSetsGet(options: ParentOptions): Promise<unknown> {
    return this.request("GET", "/v1/{parent}/dnsRecordSets:get", options, undefined, {
      consumerNetwork: options.consumerNetwork,
      domain: options.domain,
      type: options.type,
      zone: options.zone,
    });
  }

  /** `GET /v1/{parent}/dnsRecordSets:list` — lists the DNS record sets of a zone. */
  async dnsRecordSetsList(options: ParentOptions): Promise<unknown> {
    return this.request("GET", "/v1/{parent}/dnsRecordSets:list", options, undefined, {
      consumerNetwork: options.consumerNetwork,
      zone: options.zone,
    });
  }

  /** `POST /v1/{parent}/dnsRecordSets:remove` — removes a DNS record set. */
  async dnsRecordSetsRemove(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}/dnsRecordSets:remove", options, body);
  }

  /** `POST /v1/{parent}/dnsRecordSets:update` — updates a DNS record set. */
  async dnsRecordSetsUpdate(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}/dnsRecordSets:update", options, body);
  }

  /** `POST /v1/{parent}/dnsZones:add` — adds private and peering DNS zones. */
  async dnsZonesAdd(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}/dnsZones:add", options, body);
  }

  /** `GET /v1/{parent}/dnsZones:list` — lists DNS zone pairs. */
  async dnsZonesList(options: ParentOptions): Promise<unknown> {
    return this.request("GET", "/v1/{parent}/dnsZones:list", options);
  }

  /** `POST /v1/{parent}/dnsZones:remove` — removes private and peering DNS zones. */
  async dnsZonesRemove(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}/dnsZones:remove", options, body);
  }

  /** `GET /v1/{parent}/peeredDnsDomains` — lists peered DNS domains for a connection. */
  async peeredDnsDomainsList(options: ParentOptions): Promise<unknown> {
    return this.request("GET", "/v1/{parent}/peeredDnsDomains", options);
  }

  /** `POST /v1/{parent}/peeredDnsDomains` — creates a peered DNS domain. */
  async peeredDnsDomainsCreate(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}/peeredDnsDomains", options, body);
  }

  /** `POST /v1/{parent}/roles:add` — adds IAM roles in the shared VPC host project. */
  async rolesAdd(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}/roles:add", options, body);
  }

  /** `POST /v1/{parent}:addSubnetwork` — provisions a subnet in a peered network. */
  async addSubnetwork(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}:addSubnetwork", options, body);
  }

  /** `PATCH /v1/{parent}:disableVpcServiceControls` — disables VPC Service Controls. */
  async disableVpcServiceControls(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("PATCH", "/v1/{parent}:disableVpcServiceControls", options, body);
  }

  /** `PATCH /v1/{parent}:enableVpcServiceControls` — enables VPC Service Controls. */
  async enableVpcServiceControls(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("PATCH", "/v1/{parent}:enableVpcServiceControls", options, body);
  }

  /** `POST /v1/{parent}:searchRange` — finds an unused range within allocated ranges. */
  async searchRange(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}:searchRange", options, body);
  }

  /** `PATCH /v1/{parent}:updateConsumerConfig` — updates the connection consumer config. */
  async updateConsumerConfig(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("PATCH", "/v1/{parent}:updateConsumerConfig", options, body);
  }

  /** `POST /v1/{parent}:validate` — validates a consumer network, project and range. */
  async validate(options: ParentOptions, body?: JsonBody): Promise<unknown> {
    return this.request("POST", "/v1/{parent}:validate", options, body);
  }

  private async request(
    method: string,
    template: string,
    options: ParentOptions | NameOptions,
    body?: JsonBody,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<unknown> {
    const pathParams: Record<string, string> = {};
    if ("name" in options) {
      pathParams.name = options.name;
    }
    if ("parent" in options) {
      pathParams.parent = options.parent;
    }
    const path = expandPath(template, pathParams);
    const query = {
      ...commonQuery(options),
      key: options.key ?? this.apiKey,
      access_token: options.accessToken,
      ...extraQuery,
    };
    const url = this.buildUrl(path, query);
    const signal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = this.accessToken;
        if (token !== undefined && token !== "") {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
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
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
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
