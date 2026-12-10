/**
 * Zero-dependency TypeScript SDK for the App Engine Admin API v1beta
 * (`apisguru-apis-googleapis.com-appengine-v1beta-openapi`).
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
  { method: "POST", path: "/v1beta/apps", operationId: "appengine.apps.create" },
  { method: "GET", path: "/v1beta/apps/{appsId}", operationId: "appengine.apps.get" },
  { method: "PATCH", path: "/v1beta/apps/{appsId}", operationId: "appengine.apps.patch" },
  { method: "GET", path: "/v1beta/apps/{appsId}/authorizedCertificates", operationId: "appengine.apps.authorizedCertificates.list" },
  { method: "POST", path: "/v1beta/apps/{appsId}/authorizedCertificates", operationId: "appengine.apps.authorizedCertificates.create" },
  { method: "DELETE", path: "/v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", operationId: "appengine.apps.authorizedCertificates.delete" },
  { method: "GET", path: "/v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", operationId: "appengine.apps.authorizedCertificates.get" },
  { method: "PATCH", path: "/v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", operationId: "appengine.apps.authorizedCertificates.patch" },
  { method: "GET", path: "/v1beta/apps/{appsId}/authorizedDomains", operationId: "appengine.apps.authorizedDomains.list" },
  { method: "GET", path: "/v1beta/apps/{appsId}/domainMappings", operationId: "appengine.apps.domainMappings.list" },
  { method: "POST", path: "/v1beta/apps/{appsId}/domainMappings", operationId: "appengine.apps.domainMappings.create" },
  { method: "DELETE", path: "/v1beta/apps/{appsId}/domainMappings/{domainMappingsId}", operationId: "appengine.apps.domainMappings.delete" },
  { method: "GET", path: "/v1beta/apps/{appsId}/domainMappings/{domainMappingsId}", operationId: "appengine.apps.domainMappings.get" },
  { method: "PATCH", path: "/v1beta/apps/{appsId}/domainMappings/{domainMappingsId}", operationId: "appengine.apps.domainMappings.patch" },
  { method: "GET", path: "/v1beta/apps/{appsId}/firewall/ingressRules", operationId: "appengine.apps.firewall.ingressRules.list" },
  { method: "POST", path: "/v1beta/apps/{appsId}/firewall/ingressRules", operationId: "appengine.apps.firewall.ingressRules.create" },
  { method: "DELETE", path: "/v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}", operationId: "appengine.apps.firewall.ingressRules.delete" },
  { method: "GET", path: "/v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}", operationId: "appengine.apps.firewall.ingressRules.get" },
  { method: "PATCH", path: "/v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}", operationId: "appengine.apps.firewall.ingressRules.patch" },
  { method: "POST", path: "/v1beta/apps/{appsId}/firewall/ingressRules:batchUpdate", operationId: "appengine.apps.firewall.ingressRules.batchUpdate" },
  { method: "GET", path: "/v1beta/apps/{appsId}/locations", operationId: "appengine.apps.locations.list" },
  { method: "GET", path: "/v1beta/apps/{appsId}/locations/{locationsId}", operationId: "appengine.apps.locations.get" },
  { method: "GET", path: "/v1beta/apps/{appsId}/operations", operationId: "appengine.apps.operations.list" },
  { method: "GET", path: "/v1beta/apps/{appsId}/operations/{operationsId}", operationId: "appengine.apps.operations.get" },
  { method: "GET", path: "/v1beta/apps/{appsId}/services", operationId: "appengine.apps.services.list" },
  { method: "DELETE", path: "/v1beta/apps/{appsId}/services/{servicesId}", operationId: "appengine.apps.services.delete" },
  { method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}", operationId: "appengine.apps.services.get" },
  { method: "PATCH", path: "/v1beta/apps/{appsId}/services/{servicesId}", operationId: "appengine.apps.services.patch" },
  { method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions", operationId: "appengine.apps.services.versions.list" },
  { method: "POST", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions", operationId: "appengine.apps.services.versions.create" },
  { method: "DELETE", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}", operationId: "appengine.apps.services.versions.delete" },
  { method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}", operationId: "appengine.apps.services.versions.get" },
  { method: "PATCH", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}", operationId: "appengine.apps.services.versions.patch" },
  { method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances", operationId: "appengine.apps.services.versions.instances.list" },
  { method: "DELETE", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}", operationId: "appengine.apps.services.versions.instances.delete" },
  { method: "GET", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}", operationId: "appengine.apps.services.versions.instances.get" },
  { method: "POST", path: "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}:debug", operationId: "appengine.apps.services.versions.instances.debug" },
  { method: "GET", path: "/v1beta/apps/{appsId}:listRuntimes", operationId: "appengine.apps.listRuntimes" },
  { method: "POST", path: "/v1beta/apps/{appsId}:repair", operationId: "appengine.apps.repair" },
  { method: "GET", path: "/v1beta/projects/{projectsId}/locations", operationId: "appengine.projects.locations.list" },
  { method: "GET", path: "/v1beta/projects/{projectsId}/locations/{locationsId}", operationId: "appengine.projects.locations.get" },
  {
    method: "GET",
    path: "/v1beta/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
    operationId: "appengine.projects.locations.applications.authorizedDomains.list",
  },
  { method: "GET", path: "/v1beta/projects/{projectsId}/locations/{locationsId}/operations", operationId: "appengine.projects.locations.operations.list" },
  { method: "GET", path: "/v1beta/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}", operationId: "appengine.projects.locations.operations.get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters for every templated operation path. */
export interface PathParams {
  appsId?: string;
  authorizedCertificatesId?: string;
  domainMappingsId?: string;
  ingressRulesId?: string;
  locationsId?: string;
  operationsId?: string;
  servicesId?: string;
  versionsId?: string;
  instancesId?: string;
  projectsId?: string;
  applicationsId?: string;
}

/** Query parameters shared by every App Engine Admin API operation. */
export interface CommonQuery {
  "$$.xgafv"?: string;
  access_token?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Query parameters of `GET /v1beta/apps/{appsId}` and `.../services/{servicesId}`. */
export interface IncludeExtraDataQuery {
  includeExtraData?: string;
}

/** Query parameters of the paged list operations. */
export interface PagedQuery {
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Async/lazy token provider (overrides `accessToken` when set). */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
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

/** Arguments shared by the generated operation methods. */
export interface OperationArgs {
  path?: PathParams;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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

/**
 * Typed client for the App Engine Admin API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const app = await client.appsGet({ path: { appsId: "myapp" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: ClientOptions["getAccessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = (pathParams as Record<string, string | number | boolean | undefined> | undefined)?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** Execute an arbitrary operation described by {@link SDK_ENDPOINTS}. */
  async request<T>(method: string, path: string, args: OperationArgs = {}): Promise<T> {
    const url = this.buildUrl(path, args.path, args.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = this.getAccessToken ? await this.getAccessToken() : this.accessToken;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let bodyText: string | undefined;
        if (args.body !== undefined) {
          headers.set("Content-Type", "application/json");
          bodyText = JSON.stringify(args.body);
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
        args.options?.signal?.removeEventListener("abort", forwardAbort);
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

  /** `POST /v1beta/apps` — create an App Engine application. */
  appsCreate(args: OperationArgs = {}): Promise<unknown> {
    return this.request("POST", "/v1beta/apps", args);
  }

  /** `GET /v1beta/apps/{appsId}` — get an application. */
  appsGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}", args);
  }

  /** `PATCH /v1beta/apps/{appsId}` — update an application. */
  appsPatch(args: OperationArgs = {}): Promise<unknown> {
    return this.request("PATCH", "/v1beta/apps/{appsId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/authorizedCertificates` — list SSL certificates. */
  authorizedCertificatesList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/authorizedCertificates", args);
  }

  /** `POST /v1beta/apps/{appsId}/authorizedCertificates` — upload a certificate. */
  authorizedCertificatesCreate(args: OperationArgs = {}): Promise<unknown> {
    return this.request("POST", "/v1beta/apps/{appsId}/authorizedCertificates", args);
  }

  /** `DELETE /v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}`. */
  authorizedCertificatesDelete(args: OperationArgs = {}): Promise<unknown> {
    return this.request("DELETE", "/v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}`. */
  authorizedCertificatesGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", args);
  }

  /** `PATCH /v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}`. */
  authorizedCertificatesPatch(args: OperationArgs = {}): Promise<unknown> {
    return this.request("PATCH", "/v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/authorizedDomains` — list authorized domains. */
  authorizedDomainsList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/authorizedDomains", args);
  }

  /** `GET /v1beta/apps/{appsId}/domainMappings` — list domain mappings. */
  domainMappingsList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/domainMappings", args);
  }

  /** `POST /v1beta/apps/{appsId}/domainMappings` — map a domain. */
  domainMappingsCreate(args: OperationArgs = {}): Promise<unknown> {
    return this.request("POST", "/v1beta/apps/{appsId}/domainMappings", args);
  }

  /** `DELETE /v1beta/apps/{appsId}/domainMappings/{domainMappingsId}`. */
  domainMappingsDelete(args: OperationArgs = {}): Promise<unknown> {
    return this.request("DELETE", "/v1beta/apps/{appsId}/domainMappings/{domainMappingsId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/domainMappings/{domainMappingsId}`. */
  domainMappingsGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/domainMappings/{domainMappingsId}", args);
  }

  /** `PATCH /v1beta/apps/{appsId}/domainMappings/{domainMappingsId}`. */
  domainMappingsPatch(args: OperationArgs = {}): Promise<unknown> {
    return this.request("PATCH", "/v1beta/apps/{appsId}/domainMappings/{domainMappingsId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/firewall/ingressRules` — list firewall rules. */
  ingressRulesList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/firewall/ingressRules", args);
  }

  /** `POST /v1beta/apps/{appsId}/firewall/ingressRules` — create a firewall rule. */
  ingressRulesCreate(args: OperationArgs = {}): Promise<unknown> {
    return this.request("POST", "/v1beta/apps/{appsId}/firewall/ingressRules", args);
  }

  /** `DELETE /v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}`. */
  ingressRulesDelete(args: OperationArgs = {}): Promise<unknown> {
    return this.request("DELETE", "/v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}`. */
  ingressRulesGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}", args);
  }

  /** `PATCH /v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}`. */
  ingressRulesPatch(args: OperationArgs = {}): Promise<unknown> {
    return this.request("PATCH", "/v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}", args);
  }

  /** `POST /v1beta/apps/{appsId}/firewall/ingressRules:batchUpdate`. */
  ingressRulesBatchUpdate(args: OperationArgs = {}): Promise<unknown> {
    return this.request("POST", "/v1beta/apps/{appsId}/firewall/ingressRules:batchUpdate", args);
  }

  /** `GET /v1beta/apps/{appsId}/locations` — list locations. */
  locationsList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/locations", args);
  }

  /** `GET /v1beta/apps/{appsId}/locations/{locationsId}`. */
  locationsGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/locations/{locationsId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/operations` — list operations. */
  operationsList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/operations", args);
  }

  /** `GET /v1beta/apps/{appsId}/operations/{operationsId}`. */
  operationsGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/operations/{operationsId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/services` — list services. */
  servicesList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/services", args);
  }

  /** `DELETE /v1beta/apps/{appsId}/services/{servicesId}`. */
  servicesDelete(args: OperationArgs = {}): Promise<unknown> {
    return this.request("DELETE", "/v1beta/apps/{appsId}/services/{servicesId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/services/{servicesId}`. */
  servicesGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/services/{servicesId}", args);
  }

  /** `PATCH /v1beta/apps/{appsId}/services/{servicesId}`. */
  servicesPatch(args: OperationArgs = {}): Promise<unknown> {
    return this.request("PATCH", "/v1beta/apps/{appsId}/services/{servicesId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/services/{servicesId}/versions` — list versions. */
  versionsList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/services/{servicesId}/versions", args);
  }

  /** `POST /v1beta/apps/{appsId}/services/{servicesId}/versions` — deploy a version. */
  versionsCreate(args: OperationArgs = {}): Promise<unknown> {
    return this.request("POST", "/v1beta/apps/{appsId}/services/{servicesId}/versions", args);
  }

  /** `DELETE /v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}`. */
  versionsDelete(args: OperationArgs = {}): Promise<unknown> {
    return this.request("DELETE", "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}", args);
  }

  /** `GET /v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}`. */
  versionsGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}", args);
  }

  /** `PATCH /v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}`. */
  versionsPatch(args: OperationArgs = {}): Promise<unknown> {
    return this.request("PATCH", "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}", args);
  }

  /** `GET .../versions/{versionsId}/instances` — list instances. */
  instancesList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances", args);
  }

  /** `DELETE .../versions/{versionsId}/instances/{instancesId}`. */
  instancesDelete(args: OperationArgs = {}): Promise<unknown> {
    return this.request(
      "DELETE",
      "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
      args
    );
  }

  /** `GET .../versions/{versionsId}/instances/{instancesId}`. */
  instancesGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}", args);
  }

  /** `POST .../versions/{versionsId}/instances/{instancesId}:debug`. */
  instancesDebug(args: OperationArgs = {}): Promise<unknown> {
    return this.request(
      "POST",
      "/v1beta/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}:debug",
      args
    );
  }

  /** `GET /v1beta/apps/{appsId}:listRuntimes` — list available runtimes. */
  listRuntimes(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/apps/{appsId}:listRuntimes", args);
  }

  /** `POST /v1beta/apps/{appsId}:repair` — repair an application. */
  repair(args: OperationArgs = {}): Promise<unknown> {
    return this.request("POST", "/v1beta/apps/{appsId}:repair", args);
  }

  /** `GET /v1beta/projects/{projectsId}/locations` — list project locations. */
  projectsLocationsList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/projects/{projectsId}/locations", args);
  }

  /** `GET /v1beta/projects/{projectsId}/locations/{locationsId}`. */
  projectsLocationsGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/projects/{projectsId}/locations/{locationsId}", args);
  }

  /** `GET .../applications/{applicationsId}/authorizedDomains` — list authorized domains. */
  projectsApplicationsAuthorizedDomainsList(args: OperationArgs = {}): Promise<unknown> {
    return this.request(
      "GET",
      "/v1beta/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
      args
    );
  }

  /** `GET /v1beta/projects/{projectsId}/locations/{locationsId}/operations`. */
  projectsLocationsOperationsList(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/projects/{projectsId}/locations/{locationsId}/operations", args);
  }

  /** `GET /v1beta/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}`. */
  projectsLocationsOperationsGet(args: OperationArgs = {}): Promise<unknown> {
    return this.request("GET", "/v1beta/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}", args);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
