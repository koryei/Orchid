/**
 * Zero-dependency TypeScript SDK for the App Engine Admin API
 * (`apisguru-apis-googleapis.com-appengine-v1-openapi`).
 *
 * Every operation is described once in {@link ROUTES}; the exported
 * `SDK_ENDPOINTS` manifest, the typed client methods and the MCP catalogue are
 * all derived from that single compact table. Only Web Standards are used:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One compact route-table entry. */
export interface Route {
  /** HTTP verb. */
  readonly m: string;
  /** URL path template. */
  readonly p: string;
  /** camelCase method name installed on {@link OrchidClient}. */
  readonly c: string;
  /** Operation id suffix after `appengine.`. */
  readonly o: string;
  /** Query parameter names carried by the operation. */
  readonly q?: readonly string[];
  /** Whether the operation accepts a JSON request body. */
  readonly b?: boolean;
  /** Whether the request body is the first argument (body, global, options). */
  readonly f?: boolean;
}

/** Single source of truth for all 40 App Engine Admin API operations. */
export const ROUTES: readonly Route[] = [
  { m: "POST", p: "/v1/apps", c: "appsCreate", o: "apps.create", b: true, f: true },
  { m: "GET", p: "/v1/apps/{appsId}", c: "appsGet", o: "apps.get", q: ["includeExtraData"] },
  { m: "PATCH", p: "/v1/apps/{appsId}", c: "appsPatch", o: "apps.patch", q: ["updateMask"], b: true },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/authorizedCertificates",
    c: "authorizedCertificatesList",
    o: "apps.authorizedCertificates.list",
    q: ["pageSize", "pageToken", "view"],
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/authorizedCertificates",
    c: "authorizedCertificatesCreate",
    o: "apps.authorizedCertificates.create",
    b: true,
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
    c: "authorizedCertificatesDelete",
    o: "apps.authorizedCertificates.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
    c: "authorizedCertificatesGet",
    o: "apps.authorizedCertificates.get",
    q: ["view"],
  },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
    c: "authorizedCertificatesPatch",
    o: "apps.authorizedCertificates.patch",
    q: ["updateMask"],
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/authorizedDomains",
    c: "authorizedDomainsList",
    o: "apps.authorizedDomains.list",
    q: ["pageSize", "pageToken"],
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/domainMappings",
    c: "domainMappingsList",
    o: "apps.domainMappings.list",
    q: ["pageSize", "pageToken"],
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/domainMappings",
    c: "domainMappingsCreate",
    o: "apps.domainMappings.create",
    q: ["overrideStrategy"],
    b: true,
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
    c: "domainMappingsDelete",
    o: "apps.domainMappings.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
    c: "domainMappingsGet",
    o: "apps.domainMappings.get",
  },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
    c: "domainMappingsPatch",
    o: "apps.domainMappings.patch",
    q: ["updateMask"],
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/firewall/ingressRules",
    c: "ingressRulesList",
    o: "apps.firewall.ingressRules.list",
    q: ["matchingAddress", "pageSize", "pageToken"],
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/firewall/ingressRules",
    c: "ingressRulesCreate",
    o: "apps.firewall.ingressRules.create",
    b: true,
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
    c: "ingressRulesDelete",
    o: "apps.firewall.ingressRules.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
    c: "ingressRulesGet",
    o: "apps.firewall.ingressRules.get",
  },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
    c: "ingressRulesPatch",
    o: "apps.firewall.ingressRules.patch",
    q: ["updateMask"],
    b: true,
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/firewall/ingressRules:batchUpdate",
    c: "ingressRulesBatchUpdate",
    o: "apps.firewall.ingressRules.batchUpdate",
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/locations",
    c: "locationsList",
    o: "apps.locations.list",
    q: ["filter", "pageSize", "pageToken"],
  },
  { m: "GET", p: "/v1/apps/{appsId}/locations/{locationsId}", c: "locationsGet", o: "apps.locations.get" },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/operations",
    c: "operationsList",
    o: "apps.operations.list",
    q: ["filter", "pageSize", "pageToken"],
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/operations/{operationsId}",
    c: "operationsGet",
    o: "apps.operations.get",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services",
    c: "servicesList",
    o: "apps.services.list",
    q: ["pageSize", "pageToken"],
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/services/{servicesId}",
    c: "servicesDelete",
    o: "apps.services.delete",
  },
  { m: "GET", p: "/v1/apps/{appsId}/services/{servicesId}", c: "servicesGet", o: "apps.services.get" },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/services/{servicesId}",
    c: "servicesPatch",
    o: "apps.services.patch",
    q: ["migrateTraffic", "updateMask"],
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions",
    c: "versionsList",
    o: "apps.services.versions.list",
    q: ["pageSize", "pageToken", "view"],
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions",
    c: "versionsCreate",
    o: "apps.services.versions.create",
    b: true,
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
    c: "versionsDelete",
    o: "apps.services.versions.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
    c: "versionsGet",
    o: "apps.services.versions.get",
    q: ["view"],
  },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
    c: "versionsPatch",
    o: "apps.services.versions.patch",
    q: ["updateMask"],
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances",
    c: "instancesList",
    o: "apps.services.versions.instances.list",
    q: ["pageSize", "pageToken"],
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
    c: "instancesDelete",
    o: "apps.services.versions.instances.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
    c: "instancesGet",
    o: "apps.services.versions.instances.get",
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}:debug",
    c: "instancesDebug",
    o: "apps.services.versions.instances.debug",
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}:listRuntimes",
    c: "appsListRuntimes",
    o: "apps.listRuntimes",
    q: ["environment"],
  },
  { m: "POST", p: "/v1/apps/{appsId}:repair", c: "appsRepair", o: "apps.repair", b: true },
  {
    m: "GET",
    p: "/v1/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
    c: "projectsLocationsApplicationsAuthorizedDomainsList",
    o: "projects.locations.applications.authorizedDomains.list",
    q: ["pageSize", "pageToken"],
  },
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((r) => ({
  method: r.m,
  path: r.p,
  operationId: `appengine.${r.o}`,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a JSON request body. */
export type BodyValue = Record<string, unknown> | readonly unknown[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Query parameters shared by every App Engine operation. */
export interface GlobalParams {
  /** V1 error format (`1` or `2`). */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response (`json`, `media`, `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota quotaUser. */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
}

/** Path parameters, per-operation query parameters and global query parameters. */
export type Params = Record<string, string | number | boolean | undefined> & GlobalParams;

/** One precise `method(args)` signature per route, keyed by client method name. */
export interface Signatures {
  appsCreate: (body?: BodyValue, global?: GlobalParams, options?: RequestOptions) => Promise<unknown>;
  appsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  appsPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesCreate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  authorizedDomainsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  domainMappingsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  domainMappingsCreate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  domainMappingsDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  domainMappingsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  domainMappingsPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  ingressRulesList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  ingressRulesCreate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  ingressRulesDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  ingressRulesGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  ingressRulesPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  ingressRulesBatchUpdate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  locationsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  locationsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  operationsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  operationsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  servicesList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  servicesDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  servicesGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  servicesPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  versionsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  versionsCreate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  versionsDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  versionsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  versionsPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  instancesList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  instancesDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  instancesGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  instancesDebug: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  appsListRuntimes: (params: Params, options?: RequestOptions) => Promise<unknown>;
  appsRepair: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  projectsLocationsApplicationsAuthorizedDomainsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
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

const DEFAULT_BASE_URL = "https://appengine.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TEMPLATE = /\{(\w+)\}/g;

/** Global query parameters as `[wire name, params field]` pairs. */
const GLOBAL_QUERY: readonly (readonly [string, string])[] = [
  ["$.xgafv", "dollarXgafv"],
  ["access_token", "accessToken"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauth_token", "oauthToken"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["upload_protocol", "uploadProtocol"],
  ["uploadType", "uploadType"],
];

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

function pathSegment(value: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\]/.test(value)) {
    throw new Error(`Invalid path segment: ${value}`);
  }
  return encodeURIComponent(value);
}

/** Project global plus operation-specific query parameters onto wire names. */
function mergeQuery(
  params: Record<string, QueryValue> | undefined,
  names: readonly string[] | undefined
): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [wire, field] of GLOBAL_QUERY) {
    query[wire] = params?.[field];
  }
  for (const name of names ?? []) {
    query[name] = params?.[name];
  }
  return query;
}

/** Normalise the polymorphic method arguments into params, body and options. */
function requestArgs(
  args: readonly unknown[],
  route: Route
): { params: Record<string, QueryValue>; body: BodyValue | undefined; options: RequestOptions } {
  if (route.f) {
    return {
      params: (args[1] as Record<string, QueryValue> | undefined) ?? {},
      body: args[0] as BodyValue | undefined,
      options: (args[2] as RequestOptions | undefined) ?? {},
    };
  }
  return {
    params: (args[0] as Record<string, QueryValue> | undefined) ?? {},
    body: route.b ? (args[1] as BodyValue | undefined) : undefined,
    options: (args[route.b ? 2 : 1] as RequestOptions | undefined) ?? {},
  };
}

/**
 * Typed client for the App Engine Admin API.
 *
 * @example
 * const client = new OrchidClient();
 * const app = await client.appsGet({ appsId: "myapp" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const install = this as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const route of ROUTES) {
      install[route.c] = (...args: unknown[]): Promise<unknown> => {
        const { params, body, options: callOptions } = requestArgs(args, route);
        const pathParams: Record<string, string> = {};
        for (const token of route.p.match(TEMPLATE) ?? []) {
          const key = token.slice(1, -1);
          const value = params[key];
          if (value !== undefined) {
            pathParams[key] = String(value);
          }
        }
        return this.send(route.m, route.p, pathParams, mergeQuery(params, route.q), body, callOptions);
      };
    }
  }

  /** Build a same-origin URL for a template path plus query parameters. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(template) || template.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const resolved = template.replace(TEMPLATE, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return pathSegment(value);
    });
    if (resolved.includes("{") || resolved.includes("}")) {
      throw new Error(`Unresolved path template: ${template}`);
    }
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: BodyValue | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(template, pathParams, query);
    const hasBody = body !== undefined;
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
        options.signal?.removeEventListener("abort", forwardAbort);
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

/**
 * Instance surface of {@link OrchidClient}: the constructor installs one typed
 * method per {@link ROUTES} entry, declared here for static type safety.
 */
export interface OrchidClient extends Signatures {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
