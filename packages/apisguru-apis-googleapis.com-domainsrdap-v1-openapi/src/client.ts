/**
 * Zero-dependency TypeScript SDK for the Domains RDAP API (v1).
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

export interface HttpBody {
  contentType?: string;
  data?: string;
  extensions?: Array<Record<string, unknown>>;
}

export interface Link {
  href?: string;
  hreflang?: string;
  media?: string;
  rel?: string;
  title?: string;
  type?: string;
  value?: string;
}

export interface Notice {
  description?: string[];
  links?: Link[];
  title?: string;
  type?: string;
}

export interface RdapResponse {
  description?: string[];
  errorCode?: number;
  jsonResponse?: HttpBody;
  lang?: string;
  notices?: Notice[];
  rdapConformance?: string[];
  title?: string;
}

/** Query parameters shared by every Google-style discovery endpoint. */
export interface GlobalQuery {
  altJson?: boolean;
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
  xgafv?: "1" | "2";
}

export interface AutnumGetParams extends GlobalQuery {
  autnumId: string;
}

export interface DomainGetParams extends GlobalQuery {
  domainName: string;
}

export interface EntityGetParams extends GlobalQuery {
  entityId: string;
}

export interface IpGetParams extends GlobalQuery {
  ipId: string;
  ipId1: string;
}

export interface NameserverGetParams extends GlobalQuery {
  nameserverId: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export interface SdkOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
}

export const DEFAULT_BASE_URL = "https://domainsrdap.googleapis.com";

type QueryValue = string | number | boolean | undefined | null;

function toQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const name of Object.keys(params)) {
    const value = params[name];
    if (value === undefined || value === null || value === "") continue;
    search.append(name, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function globalQuery(params: GlobalQuery): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: undefined,
    alt: params.altJson ? "json" : undefined,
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

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
    return encodeSegment(value);
  });
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, message?: string) {
    super(message ?? `Domains RDAP request failed with status ${status}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

async function parseBody<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as unknown as T;
  }
}

export class DomainsRdapClient {
  readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: SdkOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetch ?? fetch;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = `${this.baseUrl}${path}${toQuery(query)}`;
    const headers = new Headers({ Accept: "application/json" });
    for (const name of Object.keys(options.headers ?? {})) {
      const value = options.headers?.[name];
      if (value !== undefined) headers.set(name, value);
    }
    if (body !== undefined) headers.set("Content-Type", "application/json");
    const init: RequestInit = { method, headers };
    if (body !== undefined) init.body = JSON.stringify(body);
    if (options.signal) init.signal = options.signal;
    const response = await this.fetchImpl(url, init);
    if (!response.ok) {
      const text = await response.text();
      throw new OrchidApiError(response.status, text);
    }
    return parseBody<T>(response);
  }

  /** GET /v1/autnum/{autnumId} */
  autnumGet(params: AutnumGetParams, options: RequestOptions = {}): Promise<RdapResponse> {
    return this.request<RdapResponse>(
      "GET",
      fillPath("/v1/autnum/{autnumId}", { autnumId: params.autnumId }),
      globalQuery(params),
      undefined,
      options
    );
  }

  /** GET /v1/domain/{domainName} */
  domainGet(params: DomainGetParams, options: RequestOptions = {}): Promise<HttpBody> {
    return this.request<HttpBody>(
      "GET",
      fillPath("/v1/domain/{domainName}", { domainName: params.domainName }),
      globalQuery(params),
      undefined,
      options
    );
  }

  /** GET /v1/domains */
  getDomains(params: GlobalQuery = {}, options: RequestOptions = {}): Promise<RdapResponse> {
    return this.request<RdapResponse>("GET", "/v1/domains", globalQuery(params), undefined, options);
  }

  /** GET /v1/entities */
  getEntities(params: GlobalQuery = {}, options: RequestOptions = {}): Promise<RdapResponse> {
    return this.request<RdapResponse>("GET", "/v1/entities", globalQuery(params), undefined, options);
  }

  /** GET /v1/entity/{entityId} */
  entityGet(params: EntityGetParams, options: RequestOptions = {}): Promise<RdapResponse> {
    return this.request<RdapResponse>(
      "GET",
      fillPath("/v1/entity/{entityId}", { entityId: params.entityId }),
      globalQuery(params),
      undefined,
      options
    );
  }

  /** GET /v1/help */
  getHelp(params: GlobalQuery = {}, options: RequestOptions = {}): Promise<HttpBody> {
    return this.request<HttpBody>("GET", "/v1/help", globalQuery(params), undefined, options);
  }

  /** GET /v1/ip */
  getIp(params: GlobalQuery = {}, options: RequestOptions = {}): Promise<HttpBody> {
    return this.request<HttpBody>("GET", "/v1/ip", globalQuery(params), undefined, options);
  }

  /** GET /v1/ip/{ipId}/{ipId1} */
  ipGet(params: IpGetParams, options: RequestOptions = {}): Promise<RdapResponse> {
    return this.request<RdapResponse>(
      "GET",
      fillPath("/v1/ip/{ipId}/{ipId1}", { ipId: params.ipId, ipId1: params.ipId1 }),
      globalQuery(params),
      undefined,
      options
    );
  }

  /** GET /v1/nameserver/{nameserverId} */
  nameserverGet(params: NameserverGetParams, options: RequestOptions = {}): Promise<RdapResponse> {
    return this.request<RdapResponse>(
      "GET",
      fillPath("/v1/nameserver/{nameserverId}", { nameserverId: params.nameserverId }),
      globalQuery(params),
      undefined,
      options
    );
  }

  /** GET /v1/nameservers */
  getNameservers(params: GlobalQuery = {}, options: RequestOptions = {}): Promise<RdapResponse> {
    return this.request<RdapResponse>("GET", "/v1/nameservers", globalQuery(params), undefined, options);
  }
}

export function createClient(options: SdkOptions = {}): DomainsRdapClient {
  return new DomainsRdapClient(options);
}

/** 100% manifest of the Domains RDAP v1 OpenAPI operations. */
export const SDK_ENDPOINTS: readonly EndpointDescriptor[] = [
  { method: "GET", path: "/v1/autnum/{autnumId}", operationId: "domainsrdap.autnum.get" },
  { method: "GET", path: "/v1/domain/{domainName}", operationId: "domainsrdap.domain.get" },
  { method: "GET", path: "/v1/domains", operationId: "domainsrdap.getDomains" },
  { method: "GET", path: "/v1/entities", operationId: "domainsrdap.getEntities" },
  { method: "GET", path: "/v1/entity/{entityId}", operationId: "domainsrdap.entity.get" },
  { method: "GET", path: "/v1/help", operationId: "domainsrdap.getHelp" },
  { method: "GET", path: "/v1/ip", operationId: "domainsrdap.getIp" },
  { method: "GET", path: "/v1/ip/{ipId}/{ipId1}", operationId: "domainsrdap.ip.get" },
  { method: "GET", path: "/v1/nameserver/{nameserverId}", operationId: "domainsrdap.nameserver.get" },
  { method: "GET", path: "/v1/nameservers", operationId: "domainsrdap.getNameservers" },
];
