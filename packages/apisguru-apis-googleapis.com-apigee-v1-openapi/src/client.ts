/**
 * Zero-dependency TypeScript SDK for the Apigee API
 * (`apisguru-apis-googleapis.com-apigee-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every operation defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/organizations", operationId: "apigee.organizations.create" },
  { method: "POST", path: "/v1/{instance}:reportStatus", operationId: "apigee.organizations.instances.reportStatus" },
  { method: "DELETE", path: "/v1/{name}", operationId: "apigee.organizations.sites.apidocs.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "apigee.organizations.sites.apidocs.getDocumentation" },
  { method: "PATCH", path: "/v1/{name}", operationId: "apigee.organizations.sites.apidocs.updateDocumentation" },
  { method: "POST", path: "/v1/{name}", operationId: "apigee.organizations.sharedflows.revisions.updateSharedFlowRevision" },
  { method: "PUT", path: "/v1/{name}", operationId: "apigee.organizations.sites.apidocs.update" },
  { method: "POST", path: "/v1/{name}/attributes", operationId: "apigee.organizations.developers.apps.attributes" },
  { method: "GET", path: "/v1/{name}/certificate", operationId: "apigee.organizations.environments.keystores.aliases.getCertificate" },
  { method: "GET", path: "/v1/{name}/csr", operationId: "apigee.organizations.environments.keystores.aliases.csr" },
  { method: "DELETE", path: "/v1/{name}/data", operationId: "apigee.organizations.environments.apis.revisions.debugsessions.deleteData" },
  { method: "DELETE", path: "/v1/{name}/deployments", operationId: "apigee.organizations.environments.sharedflows.revisions.undeploy" },
  { method: "GET", path: "/v1/{name}/deployments", operationId: "apigee.organizations.environments.sharedflows.revisions.getDeployments" },
  { method: "POST", path: "/v1/{name}/deployments", operationId: "apigee.organizations.environments.sharedflows.revisions.deploy" },
  { method: "POST", path: "/v1/{name}/deployments:generateDeployChangeReport", operationId: "apigee.organizations.environments.apis.revisions.deployments.generateDeployChangeReport" },
  { method: "POST", path: "/v1/{name}/deployments:generateUndeployChangeReport", operationId: "apigee.organizations.environments.apis.revisions.deployments.generateUndeployChangeReport" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "apigee.organizations.operations.list" },
  { method: "POST", path: "/v1/{name}:activate", operationId: "apigee.organizations.instances.natAddresses.activate" },
  { method: "POST", path: "/v1/{name}:adjust", operationId: "apigee.organizations.developers.balance.adjust" },
  { method: "POST", path: "/v1/{name}:credit", operationId: "apigee.organizations.developers.balance.credit" },
  { method: "POST", path: "/v1/{name}:disable", operationId: "apigee.organizations.environments.securityActions.disable" },
  { method: "POST", path: "/v1/{name}:enable", operationId: "apigee.organizations.environments.securityActions.enable" },
  { method: "POST", path: "/v1/{name}:expire", operationId: "apigee.organizations.developers.subscriptions.expire" },
  { method: "POST", path: "/v1/{name}:generateDownloadUrl", operationId: "apigee.organizations.environments.archiveDeployments.generateDownloadUrl" },
  { method: "GET", path: "/v1/{name}:getProjectMapping", operationId: "apigee.organizations.getProjectMapping" },
  { method: "POST", path: "/v1/{name}:getSyncAuthorization", operationId: "apigee.organizations.getSyncAuthorization" },
  { method: "GET", path: "/v1/{name}:listRevisions", operationId: "apigee.organizations.securityProfiles.listRevisions" },
  { method: "POST", path: "/v1/{name}:setAddonEnablement", operationId: "apigee.organizations.environments.addonsConfig.setAddonEnablement" },
  { method: "POST", path: "/v1/{name}:setSyncAuthorization", operationId: "apigee.organizations.setSyncAuthorization" },
  { method: "POST", path: "/v1/{orgenv}/securityStats:queryTabularStats", operationId: "apigee.organizations.environments.securityStats.queryTabularStats" },
  { method: "POST", path: "/v1/{orgenv}/securityStats:queryTimeSeriesStats", operationId: "apigee.organizations.environments.securityStats.queryTimeSeriesStats" },
  { method: "POST", path: "/v1/{org}:setAddons", operationId: "apigee.organizations.setAddons" },
  { method: "GET", path: "/v1/{parent}", operationId: "apigee.organizations.list" },
  { method: "POST", path: "/v1/{parent}/aliases", operationId: "apigee.organizations.environments.keystores.aliases.create" },
  { method: "GET", path: "/v1/{parent}/analytics/datastores", operationId: "apigee.organizations.analytics.datastores.list" },
  { method: "POST", path: "/v1/{parent}/analytics/datastores", operationId: "apigee.organizations.analytics.datastores.create" },
  { method: "POST", path: "/v1/{parent}/analytics/datastores:test", operationId: "apigee.organizations.analytics.datastores.test" },
  { method: "GET", path: "/v1/{parent}/analytics/exports", operationId: "apigee.organizations.environments.analytics.exports.list" },
  { method: "POST", path: "/v1/{parent}/analytics/exports", operationId: "apigee.organizations.environments.analytics.exports.create" },
  { method: "GET", path: "/v1/{parent}/apicategories", operationId: "apigee.organizations.sites.apicategories.list" },
  { method: "POST", path: "/v1/{parent}/apicategories", operationId: "apigee.organizations.sites.apicategories.create" },
  { method: "GET", path: "/v1/{parent}/apidocs", operationId: "apigee.organizations.sites.apidocs.list" },
  { method: "POST", path: "/v1/{parent}/apidocs", operationId: "apigee.organizations.sites.apidocs.create" },
  { method: "GET", path: "/v1/{parent}/apiproducts", operationId: "apigee.organizations.apiproducts.list" },
  { method: "POST", path: "/v1/{parent}/apiproducts", operationId: "apigee.organizations.apiproducts.create" },
  { method: "GET", path: "/v1/{parent}/apis", operationId: "apigee.organizations.apis.list" },
  { method: "POST", path: "/v1/{parent}/apis", operationId: "apigee.organizations.apis.create" },
  { method: "GET", path: "/v1/{parent}/appgroups", operationId: "apigee.organizations.appgroups.list" },
  { method: "POST", path: "/v1/{parent}/appgroups", operationId: "apigee.organizations.appgroups.create" },
  { method: "GET", path: "/v1/{parent}/apps", operationId: "apigee.organizations.developers.apps.list" },
  { method: "POST", path: "/v1/{parent}/apps", operationId: "apigee.organizations.developers.apps.create" },
  { method: "GET", path: "/v1/{parent}/archiveDeployments", operationId: "apigee.organizations.environments.archiveDeployments.list" },
  { method: "POST", path: "/v1/{parent}/archiveDeployments", operationId: "apigee.organizations.environments.archiveDeployments.create" },
  { method: "POST", path: "/v1/{parent}/archiveDeployments:generateUploadUrl", operationId: "apigee.organizations.environments.archiveDeployments.generateUploadUrl" },
  { method: "GET", path: "/v1/{parent}/attachments", operationId: "apigee.organizations.instances.attachments.list" },
  { method: "POST", path: "/v1/{parent}/attachments", operationId: "apigee.organizations.instances.attachments.create" },
  { method: "GET", path: "/v1/{parent}/attributes", operationId: "apigee.organizations.developers.attributes.list" },
  { method: "POST", path: "/v1/{parent}/attributes", operationId: "apigee.organizations.developers.attributes" },
  { method: "POST", path: "/v1/{parent}/canaryevaluations", operationId: "apigee.organizations.instances.canaryevaluations.create" },
  { method: "GET", path: "/v1/{parent}/datacollectors", operationId: "apigee.organizations.datacollectors.list" },
  { method: "POST", path: "/v1/{parent}/datacollectors", operationId: "apigee.organizations.datacollectors.create" },
  { method: "GET", path: "/v1/{parent}/debugsessions", operationId: "apigee.organizations.environments.apis.revisions.debugsessions.list" },
  { method: "POST", path: "/v1/{parent}/debugsessions", operationId: "apigee.organizations.environments.apis.revisions.debugsessions.create" },
  { method: "GET", path: "/v1/{parent}/deployments", operationId: "apigee.organizations.sharedflows.revisions.deployments.list" },
  { method: "GET", path: "/v1/{parent}/developers", operationId: "apigee.organizations.developers.list" },
  { method: "POST", path: "/v1/{parent}/developers", operationId: "apigee.organizations.developers.create" },
  { method: "GET", path: "/v1/{parent}/endpointAttachments", operationId: "apigee.organizations.endpointAttachments.list" },
  { method: "POST", path: "/v1/{parent}/endpointAttachments", operationId: "apigee.organizations.endpointAttachments.create" },
  { method: "GET", path: "/v1/{parent}/entries", operationId: "apigee.organizations.keyvaluemaps.entries.list" },
  { method: "POST", path: "/v1/{parent}/entries", operationId: "apigee.organizations.keyvaluemaps.entries.create" },
  { method: "GET", path: "/v1/{parent}/envgroups", operationId: "apigee.organizations.envgroups.list" },
  { method: "POST", path: "/v1/{parent}/envgroups", operationId: "apigee.organizations.envgroups.create" },
  { method: "POST", path: "/v1/{parent}/environments", operationId: "apigee.organizations.securityProfiles.environments.create" },
  { method: "GET", path: "/v1/{parent}/hostQueries", operationId: "apigee.organizations.hostQueries.list" },
  { method: "POST", path: "/v1/{parent}/hostQueries", operationId: "apigee.organizations.hostQueries.create" },
  { method: "GET", path: "/v1/{parent}/hostSecurityReports", operationId: "apigee.organizations.hostSecurityReports.list" },
  { method: "POST", path: "/v1/{parent}/hostSecurityReports", operationId: "apigee.organizations.hostSecurityReports.create" },
  { method: "GET", path: "/v1/{parent}/instances", operationId: "apigee.organizations.instances.list" },
  { method: "POST", path: "/v1/{parent}/instances", operationId: "apigee.organizations.instances.create" },
  { method: "POST", path: "/v1/{parent}/keys", operationId: "apigee.organizations.developers.apps.keys.create" },
  { method: "POST", path: "/v1/{parent}/keys/create", operationId: "apigee.organizations.developers.apps.keys.create.create" },
  { method: "POST", path: "/v1/{parent}/keystores", operationId: "apigee.organizations.environments.keystores.create" },
  { method: "POST", path: "/v1/{parent}/keyvaluemaps", operationId: "apigee.organizations.keyvaluemaps.create" },
  { method: "GET", path: "/v1/{parent}/natAddresses", operationId: "apigee.organizations.instances.natAddresses.list" },
  { method: "POST", path: "/v1/{parent}/natAddresses", operationId: "apigee.organizations.instances.natAddresses.create" },
  { method: "GET", path: "/v1/{parent}/overrides", operationId: "apigee.organizations.environments.traceConfig.overrides.list" },
  { method: "POST", path: "/v1/{parent}/overrides", operationId: "apigee.organizations.environments.traceConfig.overrides.create" },
  { method: "GET", path: "/v1/{parent}/queries", operationId: "apigee.organizations.environments.queries.list" },
  { method: "POST", path: "/v1/{parent}/queries", operationId: "apigee.organizations.environments.queries.create" },
  { method: "GET", path: "/v1/{parent}/rateplans", operationId: "apigee.organizations.apiproducts.rateplans.list" },
  { method: "POST", path: "/v1/{parent}/rateplans", operationId: "apigee.organizations.apiproducts.rateplans.create" },
  { method: "POST", path: "/v1/{parent}/references", operationId: "apigee.organizations.environments.references.create" },
  { method: "GET", path: "/v1/{parent}/reports", operationId: "apigee.organizations.reports.list" },
  { method: "POST", path: "/v1/{parent}/reports", operationId: "apigee.organizations.reports.create" },
  { method: "GET", path: "/v1/{parent}/resourcefiles", operationId: "apigee.organizations.environments.resourcefiles.list" },
  { method: "POST", path: "/v1/{parent}/resourcefiles", operationId: "apigee.organizations.environments.resourcefiles.create" },
  { method: "GET", path: "/v1/{parent}/resourcefiles/{type}", operationId: "apigee.organizations.environments.resourcefiles.listEnvironmentResources" },
  { method: "DELETE", path: "/v1/{parent}/resourcefiles/{type}/{name}", operationId: "apigee.organizations.environments.resourcefiles.delete" },
  { method: "GET", path: "/v1/{parent}/resourcefiles/{type}/{name}", operationId: "apigee.organizations.environments.resourcefiles.get" },
  { method: "PUT", path: "/v1/{parent}/resourcefiles/{type}/{name}", operationId: "apigee.organizations.environments.resourcefiles.update" },
  { method: "GET", path: "/v1/{parent}/securityActions", operationId: "apigee.organizations.environments.securityActions.list" },
  { method: "POST", path: "/v1/{parent}/securityActions", operationId: "apigee.organizations.environments.securityActions.create" },
  { method: "GET", path: "/v1/{parent}/securityIncidents", operationId: "apigee.organizations.environments.securityIncidents.list" },
  { method: "POST", path: "/v1/{parent}/securityIncidents:batchUpdate", operationId: "apigee.organizations.environments.securityIncidents.batchUpdate" },
  { method: "GET", path: "/v1/{parent}/securityProfiles", operationId: "apigee.organizations.securityProfiles.list" },
  { method: "POST", path: "/v1/{parent}/securityProfiles", operationId: "apigee.organizations.securityProfiles.create" },
  { method: "GET", path: "/v1/{parent}/securityReports", operationId: "apigee.organizations.environments.securityReports.list" },
  { method: "POST", path: "/v1/{parent}/securityReports", operationId: "apigee.organizations.environments.securityReports.create" },
  { method: "GET", path: "/v1/{parent}/sharedflows", operationId: "apigee.organizations.sharedflows.list" },
  { method: "POST", path: "/v1/{parent}/sharedflows", operationId: "apigee.organizations.sharedflows.create" },
  { method: "GET", path: "/v1/{parent}/subscriptions", operationId: "apigee.organizations.developers.subscriptions.list" },
  { method: "POST", path: "/v1/{parent}/subscriptions", operationId: "apigee.organizations.developers.subscriptions.create" },
  { method: "POST", path: "/v1/{parent}/targetservers", operationId: "apigee.organizations.environments.targetservers.create" },
  { method: "POST", path: "/v1/{parent}:subscribe", operationId: "apigee.organizations.environments.subscribe" },
  { method: "POST", path: "/v1/{parent}:unsubscribe", operationId: "apigee.organizations.environments.unsubscribe" },
  { method: "POST", path: "/v1/{profileEnvironment}:computeEnvironmentScores", operationId: "apigee.organizations.securityProfiles.environments.computeEnvironmentScores" },
  { method: "POST", path: "/v1/{project}:provisionOrganization", operationId: "apigee.projects.provisionOrganization" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "apigee.organizations.environments.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "apigee.organizations.environments.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "apigee.organizations.environments.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** JSON-compatible value accepted as a request body or returned by the API. */
export type JsonBody =
  | string
  | number
  | boolean
  | null
  | readonly JsonBody[]
  | { readonly [key: string]: JsonBody | undefined };

/** Constructor options for {@link ApigeeClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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
  /** Cancellation signal forwarded to the underlying fetch. */
  signal?: AbortSignal;
  /** JSON request body for POST/PUT/PATCH operations. */
  body?: JsonBody;
  /** Extra query parameters (`fields`, `prettyPrint`, `alt`, ...). */
  query?: Record<string, QueryValue>;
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

const DEFAULT_BASE_URL = "https://apigee.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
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

/** Path and query values accepted by a generated endpoint method. */
export type EndpointParams = Record<string, QueryValue>;

/**
 * Typed client for the Apigee API. One method per OpenAPI operation is
 * declared on the class; each forwards to {@link ApigeeClient.request}.
 *
 * @example
 * const client = new ApigeeClient({ accessToken: token });
 * const orgs = await client.organizationsList({ parent: "organizations" });
 */
export class ApigeeClient {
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
  buildUrl(path: string, params: EndpointParams = {}, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const used = new Set<string>();
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      used.add(key);
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(params)) {
      if (!used.has(key) && value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", sanitizeHeaderValue(this.apiKey));
    }
    return url;
  }

  /** Execute an operation described by an OpenAPI path template. */
  async request(
    method: string,
    path: string,
    params: EndpointParams = {},
    options: RequestOptions = {}
  ): Promise<JsonBody> {
    const url = this.buildUrl(path, params, options.query);
    const hasBody = options.body !== undefined;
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as JsonBody;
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

  /** `POST /v1/organizations` — apigee.organizations.create */
  async organizationsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/organizations", params, options);
  }

  /** `POST /v1/{instance}:reportStatus` — apigee.organizations.instances.reportStatus */
  async instancesReportStatus(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{instance}:reportStatus", params, options);
  }

  /** `DELETE /v1/{name}` — apigee.organizations.sites.apidocs.delete */
  async sitesApidocsDelete(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("DELETE", "/v1/{name}", params, options);
  }

  /** `GET /v1/{name}` — apigee.organizations.sites.apidocs.getDocumentation */
  async sitesApidocsGetDocumentation(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{name}", params, options);
  }

  /** `PATCH /v1/{name}` — apigee.organizations.sites.apidocs.updateDocumentation */
  async sitesApidocsUpdateDocumentation(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("PATCH", "/v1/{name}", params, options);
  }

  /** `POST /v1/{name}` — apigee.organizations.sharedflows.revisions.updateSharedFlowRevision */
  async sharedflowsRevisionsUpdateSharedFlowRevision(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}", params, options);
  }

  /** `PUT /v1/{name}` — apigee.organizations.sites.apidocs.update */
  async sitesApidocsUpdate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("PUT", "/v1/{name}", params, options);
  }

  /** `POST /v1/{name}/attributes` — apigee.organizations.developers.apps.attributes */
  async developersAppsAttributes(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}/attributes", params, options);
  }

  /** `GET /v1/{name}/certificate` — apigee.organizations.environments.keystores.aliases.getCertificate */
  async keystoresAliasesGetCertificate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{name}/certificate", params, options);
  }

  /** `GET /v1/{name}/csr` — apigee.organizations.environments.keystores.aliases.csr */
  async keystoresAliasesCsr(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{name}/csr", params, options);
  }

  /** `DELETE /v1/{name}/data` — apigee.organizations.environments.apis.revisions.debugsessions.deleteData */
  async debugsessionsDeleteData(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("DELETE", "/v1/{name}/data", params, options);
  }

  /** `DELETE /v1/{name}/deployments` — apigee.organizations.environments.sharedflows.revisions.undeploy */
  async sharedflowsRevisionsUndeploy(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("DELETE", "/v1/{name}/deployments", params, options);
  }

  /** `GET /v1/{name}/deployments` — apigee.organizations.environments.sharedflows.revisions.getDeployments */
  async sharedflowsRevisionsGetDeployments(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{name}/deployments", params, options);
  }

  /** `POST /v1/{name}/deployments` — apigee.organizations.environments.sharedflows.revisions.deploy */
  async sharedflowsRevisionsDeploy(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}/deployments", params, options);
  }

  /** `POST /v1/{name}/deployments:generateDeployChangeReport` — apigee.organizations.environments.apis.revisions.deployments.generateDeployChangeReport */
  async deploymentsGenerateDeployChangeReport(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}/deployments:generateDeployChangeReport", params, options);
  }

  /** `POST /v1/{name}/deployments:generateUndeployChangeReport` — apigee.organizations.environments.apis.revisions.deployments.generateUndeployChangeReport */
  async deploymentsGenerateUndeployChangeReport(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}/deployments:generateUndeployChangeReport", params, options);
  }

  /** `GET /v1/{name}/operations` — apigee.organizations.operations.list */
  async operationsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{name}/operations", params, options);
  }

  /** `POST /v1/{name}:activate` — apigee.organizations.instances.natAddresses.activate */
  async natAddressesActivate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:activate", params, options);
  }

  /** `POST /v1/{name}:adjust` — apigee.organizations.developers.balance.adjust */
  async developersBalanceAdjust(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:adjust", params, options);
  }

  /** `POST /v1/{name}:credit` — apigee.organizations.developers.balance.credit */
  async developersBalanceCredit(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:credit", params, options);
  }

  /** `POST /v1/{name}:disable` — apigee.organizations.environments.securityActions.disable */
  async securityActionsDisable(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:disable", params, options);
  }

  /** `POST /v1/{name}:enable` — apigee.organizations.environments.securityActions.enable */
  async securityActionsEnable(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:enable", params, options);
  }

  /** `POST /v1/{name}:expire` — apigee.organizations.developers.subscriptions.expire */
  async subscriptionsExpire(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:expire", params, options);
  }

  /** `POST /v1/{name}:generateDownloadUrl` — apigee.organizations.environments.archiveDeployments.generateDownloadUrl */
  async archiveDeploymentsGenerateDownloadUrl(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:generateDownloadUrl", params, options);
  }

  /** `GET /v1/{name}:getProjectMapping` — apigee.organizations.getProjectMapping */
  async organizationsGetProjectMapping(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{name}:getProjectMapping", params, options);
  }

  /** `POST /v1/{name}:getSyncAuthorization` — apigee.organizations.getSyncAuthorization */
  async organizationsGetSyncAuthorization(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:getSyncAuthorization", params, options);
  }

  /** `GET /v1/{name}:listRevisions` — apigee.organizations.securityProfiles.listRevisions */
  async securityProfilesListRevisions(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{name}:listRevisions", params, options);
  }

  /** `POST /v1/{name}:setAddonEnablement` — apigee.organizations.environments.addonsConfig.setAddonEnablement */
  async addonsConfigSetAddonEnablement(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:setAddonEnablement", params, options);
  }

  /** `POST /v1/{name}:setSyncAuthorization` — apigee.organizations.setSyncAuthorization */
  async organizationsSetSyncAuthorization(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{name}:setSyncAuthorization", params, options);
  }

  /** `POST /v1/{orgenv}/securityStats:queryTabularStats` — apigee.organizations.environments.securityStats.queryTabularStats */
  async securityStatsQueryTabularStats(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{orgenv}/securityStats:queryTabularStats", params, options);
  }

  /** `POST /v1/{orgenv}/securityStats:queryTimeSeriesStats` — apigee.organizations.environments.securityStats.queryTimeSeriesStats */
  async securityStatsQueryTimeSeriesStats(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{orgenv}/securityStats:queryTimeSeriesStats", params, options);
  }

  /** `POST /v1/{org}:setAddons` — apigee.organizations.setAddons */
  async organizationsSetAddons(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{org}:setAddons", params, options);
  }

  /** `GET /v1/{parent}` — apigee.organizations.list */
  async organizationsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}", params, options);
  }

  /** `POST /v1/{parent}/aliases` — apigee.organizations.environments.keystores.aliases.create */
  async keystoresAliasesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/aliases", params, options);
  }

  /** `GET /v1/{parent}/analytics/datastores` — apigee.organizations.analytics.datastores.list */
  async analyticsDatastoresList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/analytics/datastores", params, options);
  }

  /** `POST /v1/{parent}/analytics/datastores` — apigee.organizations.analytics.datastores.create */
  async analyticsDatastoresCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/analytics/datastores", params, options);
  }

  /** `POST /v1/{parent}/analytics/datastores:test` — apigee.organizations.analytics.datastores.test */
  async analyticsDatastoresTest(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/analytics/datastores:test", params, options);
  }

  /** `GET /v1/{parent}/analytics/exports` — apigee.organizations.environments.analytics.exports.list */
  async analyticsExportsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/analytics/exports", params, options);
  }

  /** `POST /v1/{parent}/analytics/exports` — apigee.organizations.environments.analytics.exports.create */
  async analyticsExportsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/analytics/exports", params, options);
  }

  /** `GET /v1/{parent}/apicategories` — apigee.organizations.sites.apicategories.list */
  async sitesApicategoriesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/apicategories", params, options);
  }

  /** `POST /v1/{parent}/apicategories` — apigee.organizations.sites.apicategories.create */
  async sitesApicategoriesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/apicategories", params, options);
  }

  /** `GET /v1/{parent}/apidocs` — apigee.organizations.sites.apidocs.list */
  async sitesApidocsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/apidocs", params, options);
  }

  /** `POST /v1/{parent}/apidocs` — apigee.organizations.sites.apidocs.create */
  async sitesApidocsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/apidocs", params, options);
  }

  /** `GET /v1/{parent}/apiproducts` — apigee.organizations.apiproducts.list */
  async apiproductsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/apiproducts", params, options);
  }

  /** `POST /v1/{parent}/apiproducts` — apigee.organizations.apiproducts.create */
  async apiproductsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/apiproducts", params, options);
  }

  /** `GET /v1/{parent}/apis` — apigee.organizations.apis.list */
  async apisList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/apis", params, options);
  }

  /** `POST /v1/{parent}/apis` — apigee.organizations.apis.create */
  async apisCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/apis", params, options);
  }

  /** `GET /v1/{parent}/appgroups` — apigee.organizations.appgroups.list */
  async appgroupsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/appgroups", params, options);
  }

  /** `POST /v1/{parent}/appgroups` — apigee.organizations.appgroups.create */
  async appgroupsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/appgroups", params, options);
  }

  /** `GET /v1/{parent}/apps` — apigee.organizations.developers.apps.list */
  async developersAppsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/apps", params, options);
  }

  /** `POST /v1/{parent}/apps` — apigee.organizations.developers.apps.create */
  async developersAppsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/apps", params, options);
  }

  /** `GET /v1/{parent}/archiveDeployments` — apigee.organizations.environments.archiveDeployments.list */
  async archiveDeploymentsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/archiveDeployments", params, options);
  }

  /** `POST /v1/{parent}/archiveDeployments` — apigee.organizations.environments.archiveDeployments.create */
  async archiveDeploymentsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/archiveDeployments", params, options);
  }

  /** `POST /v1/{parent}/archiveDeployments:generateUploadUrl` — apigee.organizations.environments.archiveDeployments.generateUploadUrl */
  async archiveDeploymentsGenerateUploadUrl(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/archiveDeployments:generateUploadUrl", params, options);
  }

  /** `GET /v1/{parent}/attachments` — apigee.organizations.instances.attachments.list */
  async attachmentsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/attachments", params, options);
  }

  /** `POST /v1/{parent}/attachments` — apigee.organizations.instances.attachments.create */
  async attachmentsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/attachments", params, options);
  }

  /** `GET /v1/{parent}/attributes` — apigee.organizations.developers.attributes.list */
  async developersAttributesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/attributes", params, options);
  }

  /** `POST /v1/{parent}/attributes` — apigee.organizations.developers.attributes */
  async developersAttributesUpdate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/attributes", params, options);
  }

  /** `POST /v1/{parent}/canaryevaluations` — apigee.organizations.instances.canaryevaluations.create */
  async canaryevaluationsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/canaryevaluations", params, options);
  }

  /** `GET /v1/{parent}/datacollectors` — apigee.organizations.datacollectors.list */
  async datacollectorsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/datacollectors", params, options);
  }

  /** `POST /v1/{parent}/datacollectors` — apigee.organizations.datacollectors.create */
  async datacollectorsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/datacollectors", params, options);
  }

  /** `GET /v1/{parent}/debugsessions` — apigee.organizations.environments.apis.revisions.debugsessions.list */
  async debugsessionsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/debugsessions", params, options);
  }

  /** `POST /v1/{parent}/debugsessions` — apigee.organizations.environments.apis.revisions.debugsessions.create */
  async debugsessionsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/debugsessions", params, options);
  }

  /** `GET /v1/{parent}/deployments` — apigee.organizations.sharedflows.revisions.deployments.list */
  async sharedflowsRevisionsDeploymentsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/deployments", params, options);
  }

  /** `GET /v1/{parent}/developers` — apigee.organizations.developers.list */
  async developersList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/developers", params, options);
  }

  /** `POST /v1/{parent}/developers` — apigee.organizations.developers.create */
  async developersCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/developers", params, options);
  }

  /** `GET /v1/{parent}/endpointAttachments` — apigee.organizations.endpointAttachments.list */
  async endpointAttachmentsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/endpointAttachments", params, options);
  }

  /** `POST /v1/{parent}/endpointAttachments` — apigee.organizations.endpointAttachments.create */
  async endpointAttachmentsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/endpointAttachments", params, options);
  }

  /** `GET /v1/{parent}/entries` — apigee.organizations.keyvaluemaps.entries.list */
  async keyvaluemapsEntriesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/entries", params, options);
  }

  /** `POST /v1/{parent}/entries` — apigee.organizations.keyvaluemaps.entries.create */
  async keyvaluemapsEntriesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/entries", params, options);
  }

  /** `GET /v1/{parent}/envgroups` — apigee.organizations.envgroups.list */
  async envgroupsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/envgroups", params, options);
  }

  /** `POST /v1/{parent}/envgroups` — apigee.organizations.envgroups.create */
  async envgroupsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/envgroups", params, options);
  }

  /** `POST /v1/{parent}/environments` — apigee.organizations.securityProfiles.environments.create */
  async securityProfilesEnvironmentsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/environments", params, options);
  }

  /** `GET /v1/{parent}/hostQueries` — apigee.organizations.hostQueries.list */
  async hostQueriesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/hostQueries", params, options);
  }

  /** `POST /v1/{parent}/hostQueries` — apigee.organizations.hostQueries.create */
  async hostQueriesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/hostQueries", params, options);
  }

  /** `GET /v1/{parent}/hostSecurityReports` — apigee.organizations.hostSecurityReports.list */
  async hostSecurityReportsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/hostSecurityReports", params, options);
  }

  /** `POST /v1/{parent}/hostSecurityReports` — apigee.organizations.hostSecurityReports.create */
  async hostSecurityReportsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/hostSecurityReports", params, options);
  }

  /** `GET /v1/{parent}/instances` — apigee.organizations.instances.list */
  async instancesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/instances", params, options);
  }

  /** `POST /v1/{parent}/instances` — apigee.organizations.instances.create */
  async instancesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/instances", params, options);
  }

  /** `POST /v1/{parent}/keys` — apigee.organizations.developers.apps.keys.create */
  async developerAppKeysCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/keys", params, options);
  }

  /** `POST /v1/{parent}/keys/create` — apigee.organizations.developers.apps.keys.create.create */
  async developerAppKeysCreateCustom(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/keys/create", params, options);
  }

  /** `POST /v1/{parent}/keystores` — apigee.organizations.environments.keystores.create */
  async keystoresCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/keystores", params, options);
  }

  /** `POST /v1/{parent}/keyvaluemaps` — apigee.organizations.keyvaluemaps.create */
  async keyvaluemapsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/keyvaluemaps", params, options);
  }

  /** `GET /v1/{parent}/natAddresses` — apigee.organizations.instances.natAddresses.list */
  async natAddressesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/natAddresses", params, options);
  }

  /** `POST /v1/{parent}/natAddresses` — apigee.organizations.instances.natAddresses.create */
  async natAddressesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/natAddresses", params, options);
  }

  /** `GET /v1/{parent}/overrides` — apigee.organizations.environments.traceConfig.overrides.list */
  async traceConfigOverridesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/overrides", params, options);
  }

  /** `POST /v1/{parent}/overrides` — apigee.organizations.environments.traceConfig.overrides.create */
  async traceConfigOverridesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/overrides", params, options);
  }

  /** `GET /v1/{parent}/queries` — apigee.organizations.environments.queries.list */
  async queriesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/queries", params, options);
  }

  /** `POST /v1/{parent}/queries` — apigee.organizations.environments.queries.create */
  async queriesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/queries", params, options);
  }

  /** `GET /v1/{parent}/rateplans` — apigee.organizations.apiproducts.rateplans.list */
  async rateplansList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/rateplans", params, options);
  }

  /** `POST /v1/{parent}/rateplans` — apigee.organizations.apiproducts.rateplans.create */
  async rateplansCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/rateplans", params, options);
  }

  /** `POST /v1/{parent}/references` — apigee.organizations.environments.references.create */
  async referencesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/references", params, options);
  }

  /** `GET /v1/{parent}/reports` — apigee.organizations.reports.list */
  async reportsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/reports", params, options);
  }

  /** `POST /v1/{parent}/reports` — apigee.organizations.reports.create */
  async reportsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/reports", params, options);
  }

  /** `GET /v1/{parent}/resourcefiles` — apigee.organizations.environments.resourcefiles.list */
  async resourcefilesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/resourcefiles", params, options);
  }

  /** `POST /v1/{parent}/resourcefiles` — apigee.organizations.environments.resourcefiles.create */
  async resourcefilesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/resourcefiles", params, options);
  }

  /** `GET /v1/{parent}/resourcefiles/{type}` — apigee.organizations.environments.resourcefiles.listEnvironmentResources */
  async resourcefilesListEnvironmentResources(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/resourcefiles/{type}", params, options);
  }

  /** `DELETE /v1/{parent}/resourcefiles/{type}/{name}` — apigee.organizations.environments.resourcefiles.delete */
  async resourcefilesDelete(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("DELETE", "/v1/{parent}/resourcefiles/{type}/{name}", params, options);
  }

  /** `GET /v1/{parent}/resourcefiles/{type}/{name}` — apigee.organizations.environments.resourcefiles.get */
  async resourcefilesGet(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/resourcefiles/{type}/{name}", params, options);
  }

  /** `PUT /v1/{parent}/resourcefiles/{type}/{name}` — apigee.organizations.environments.resourcefiles.update */
  async resourcefilesUpdate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("PUT", "/v1/{parent}/resourcefiles/{type}/{name}", params, options);
  }

  /** `GET /v1/{parent}/securityActions` — apigee.organizations.environments.securityActions.list */
  async securityActionsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/securityActions", params, options);
  }

  /** `POST /v1/{parent}/securityActions` — apigee.organizations.environments.securityActions.create */
  async securityActionsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/securityActions", params, options);
  }

  /** `GET /v1/{parent}/securityIncidents` — apigee.organizations.environments.securityIncidents.list */
  async securityIncidentsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/securityIncidents", params, options);
  }

  /** `POST /v1/{parent}/securityIncidents:batchUpdate` — apigee.organizations.environments.securityIncidents.batchUpdate */
  async securityIncidentsBatchUpdate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/securityIncidents:batchUpdate", params, options);
  }

  /** `GET /v1/{parent}/securityProfiles` — apigee.organizations.securityProfiles.list */
  async securityProfilesList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/securityProfiles", params, options);
  }

  /** `POST /v1/{parent}/securityProfiles` — apigee.organizations.securityProfiles.create */
  async securityProfilesCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/securityProfiles", params, options);
  }

  /** `GET /v1/{parent}/securityReports` — apigee.organizations.environments.securityReports.list */
  async securityReportsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/securityReports", params, options);
  }

  /** `POST /v1/{parent}/securityReports` — apigee.organizations.environments.securityReports.create */
  async securityReportsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/securityReports", params, options);
  }

  /** `GET /v1/{parent}/sharedflows` — apigee.organizations.sharedflows.list */
  async sharedflowsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/sharedflows", params, options);
  }

  /** `POST /v1/{parent}/sharedflows` — apigee.organizations.sharedflows.create */
  async sharedflowsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/sharedflows", params, options);
  }

  /** `GET /v1/{parent}/subscriptions` — apigee.organizations.developers.subscriptions.list */
  async subscriptionsList(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{parent}/subscriptions", params, options);
  }

  /** `POST /v1/{parent}/subscriptions` — apigee.organizations.developers.subscriptions.create */
  async subscriptionsCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/subscriptions", params, options);
  }

  /** `POST /v1/{parent}/targetservers` — apigee.organizations.environments.targetservers.create */
  async targetserversCreate(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}/targetservers", params, options);
  }

  /** `POST /v1/{parent}:subscribe` — apigee.organizations.environments.subscribe */
  async environmentsSubscribe(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}:subscribe", params, options);
  }

  /** `POST /v1/{parent}:unsubscribe` — apigee.organizations.environments.unsubscribe */
  async environmentsUnsubscribe(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{parent}:unsubscribe", params, options);
  }

  /** `POST /v1/{profileEnvironment}:computeEnvironmentScores` — apigee.organizations.securityProfiles.environments.computeEnvironmentScores */
  async securityProfilesEnvironmentsComputeEnvironmentScores(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{profileEnvironment}:computeEnvironmentScores", params, options);
  }

  /** `POST /v1/{project}:provisionOrganization` — apigee.projects.provisionOrganization */
  async projectsProvisionOrganization(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{project}:provisionOrganization", params, options);
  }

  /** `GET /v1/{resource}:getIamPolicy` — apigee.organizations.environments.getIamPolicy */
  async environmentsGetIamPolicy(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("GET", "/v1/{resource}:getIamPolicy", params, options);
  }

  /** `POST /v1/{resource}:setIamPolicy` — apigee.organizations.environments.setIamPolicy */
  async environmentsSetIamPolicy(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{resource}:setIamPolicy", params, options);
  }

  /** `POST /v1/{resource}:testIamPermissions` — apigee.organizations.environments.testIamPermissions */
  async environmentsTestIamPermissions(params: EndpointParams = {}, options: RequestOptions = {}): Promise<JsonBody> {
    return this.request("POST", "/v1/{resource}:testIamPermissions", params, options);
  }
}

/** Convenience factory mirroring `new ApigeeClient(options)`. */
export function createClient(options: ClientOptions = {}): ApigeeClient {
  return new ApigeeClient(options);
}
