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

/**
 * Every operation of the OpenAPI document, one per line:
 * `METHOD path operationId methodName`.
 */
const ROUTE_DEFS = [
  "POST /v1/organizations apigee.organizations.create organizationsCreate",
  "POST /v1/{instance}:reportStatus apigee.organizations.instances.reportStatus instancesReportStatus",
  "DELETE /v1/{name} apigee.organizations.sites.apidocs.delete sitesApidocsDelete",
  "GET /v1/{name} apigee.organizations.sites.apidocs.getDocumentation sitesApidocsGetDocumentation",
  "PATCH /v1/{name} apigee.organizations.sites.apidocs.updateDocumentation sitesApidocsUpdateDocumentation",
  "POST /v1/{name} apigee.organizations.sharedflows.revisions.updateSharedFlowRevision sharedflowsRevisionsUpdateSharedFlowRevision",
  "PUT /v1/{name} apigee.organizations.sites.apidocs.update sitesApidocsUpdate",
  "POST /v1/{name}/attributes apigee.organizations.developers.apps.attributes developersAppsAttributes",
  "GET /v1/{name}/certificate apigee.organizations.environments.keystores.aliases.getCertificate keystoresAliasesGetCertificate",
  "GET /v1/{name}/csr apigee.organizations.environments.keystores.aliases.csr keystoresAliasesCsr",
  "DELETE /v1/{name}/data apigee.organizations.environments.apis.revisions.debugsessions.deleteData debugsessionsDeleteData",
  "DELETE /v1/{name}/deployments apigee.organizations.environments.sharedflows.revisions.undeploy sharedflowsRevisionsUndeploy",
  "GET /v1/{name}/deployments apigee.organizations.environments.sharedflows.revisions.getDeployments sharedflowsRevisionsGetDeployments",
  "POST /v1/{name}/deployments apigee.organizations.environments.sharedflows.revisions.deploy sharedflowsRevisionsDeploy",
  "POST /v1/{name}/deployments:generateDeployChangeReport apigee.organizations.environments.apis.revisions.deployments.generateDeployChangeReport deploymentsGenerateDeployChangeReport",
  "POST /v1/{name}/deployments:generateUndeployChangeReport apigee.organizations.environments.apis.revisions.deployments.generateUndeployChangeReport deploymentsGenerateUndeployChangeReport",
  "GET /v1/{name}/operations apigee.organizations.operations.list operationsList",
  "POST /v1/{name}:activate apigee.organizations.instances.natAddresses.activate natAddressesActivate",
  "POST /v1/{name}:adjust apigee.organizations.developers.balance.adjust developersBalanceAdjust",
  "POST /v1/{name}:credit apigee.organizations.developers.balance.credit developersBalanceCredit",
  "POST /v1/{name}:disable apigee.organizations.environments.securityActions.disable securityActionsDisable",
  "POST /v1/{name}:enable apigee.organizations.environments.securityActions.enable securityActionsEnable",
  "POST /v1/{name}:expire apigee.organizations.developers.subscriptions.expire subscriptionsExpire",
  "POST /v1/{name}:generateDownloadUrl apigee.organizations.environments.archiveDeployments.generateDownloadUrl archiveDeploymentsGenerateDownloadUrl",
  "GET /v1/{name}:getProjectMapping apigee.organizations.getProjectMapping organizationsGetProjectMapping",
  "POST /v1/{name}:getSyncAuthorization apigee.organizations.getSyncAuthorization organizationsGetSyncAuthorization",
  "GET /v1/{name}:listRevisions apigee.organizations.securityProfiles.listRevisions securityProfilesListRevisions",
  "POST /v1/{name}:setAddonEnablement apigee.organizations.environments.addonsConfig.setAddonEnablement addonsConfigSetAddonEnablement",
  "POST /v1/{name}:setSyncAuthorization apigee.organizations.setSyncAuthorization organizationsSetSyncAuthorization",
  "POST /v1/{orgenv}/securityStats:queryTabularStats apigee.organizations.environments.securityStats.queryTabularStats securityStatsQueryTabularStats",
  "POST /v1/{orgenv}/securityStats:queryTimeSeriesStats apigee.organizations.environments.securityStats.queryTimeSeriesStats securityStatsQueryTimeSeriesStats",
  "POST /v1/{org}:setAddons apigee.organizations.setAddons organizationsSetAddons",
  "GET /v1/{parent} apigee.organizations.list organizationsList",
  "POST /v1/{parent}/aliases apigee.organizations.environments.keystores.aliases.create keystoresAliasesCreate",
  "GET /v1/{parent}/analytics/datastores apigee.organizations.analytics.datastores.list analyticsDatastoresList",
  "POST /v1/{parent}/analytics/datastores apigee.organizations.analytics.datastores.create analyticsDatastoresCreate",
  "POST /v1/{parent}/analytics/datastores:test apigee.organizations.analytics.datastores.test analyticsDatastoresTest",
  "GET /v1/{parent}/analytics/exports apigee.organizations.environments.analytics.exports.list analyticsExportsList",
  "POST /v1/{parent}/analytics/exports apigee.organizations.environments.analytics.exports.create analyticsExportsCreate",
  "GET /v1/{parent}/apicategories apigee.organizations.sites.apicategories.list sitesApicategoriesList",
  "POST /v1/{parent}/apicategories apigee.organizations.sites.apicategories.create sitesApicategoriesCreate",
  "GET /v1/{parent}/apidocs apigee.organizations.sites.apidocs.list sitesApidocsList",
  "POST /v1/{parent}/apidocs apigee.organizations.sites.apidocs.create sitesApidocsCreate",
  "GET /v1/{parent}/apiproducts apigee.organizations.apiproducts.list apiproductsList",
  "POST /v1/{parent}/apiproducts apigee.organizations.apiproducts.create apiproductsCreate",
  "GET /v1/{parent}/apis apigee.organizations.apis.list apisList",
  "POST /v1/{parent}/apis apigee.organizations.apis.create apisCreate",
  "GET /v1/{parent}/appgroups apigee.organizations.appgroups.list appgroupsList",
  "POST /v1/{parent}/appgroups apigee.organizations.appgroups.create appgroupsCreate",
  "GET /v1/{parent}/apps apigee.organizations.developers.apps.list developersAppsList",
  "POST /v1/{parent}/apps apigee.organizations.developers.apps.create developersAppsCreate",
  "GET /v1/{parent}/archiveDeployments apigee.organizations.environments.archiveDeployments.list archiveDeploymentsList",
  "POST /v1/{parent}/archiveDeployments apigee.organizations.environments.archiveDeployments.create archiveDeploymentsCreate",
  "POST /v1/{parent}/archiveDeployments:generateUploadUrl apigee.organizations.environments.archiveDeployments.generateUploadUrl archiveDeploymentsGenerateUploadUrl",
  "GET /v1/{parent}/attachments apigee.organizations.instances.attachments.list attachmentsList",
  "POST /v1/{parent}/attachments apigee.organizations.instances.attachments.create attachmentsCreate",
  "GET /v1/{parent}/attributes apigee.organizations.developers.attributes.list developersAttributesList",
  "POST /v1/{parent}/attributes apigee.organizations.developers.attributes developersAttributesUpdate",
  "POST /v1/{parent}/canaryevaluations apigee.organizations.instances.canaryevaluations.create canaryevaluationsCreate",
  "GET /v1/{parent}/datacollectors apigee.organizations.datacollectors.list datacollectorsList",
  "POST /v1/{parent}/datacollectors apigee.organizations.datacollectors.create datacollectorsCreate",
  "GET /v1/{parent}/debugsessions apigee.organizations.environments.apis.revisions.debugsessions.list debugsessionsList",
  "POST /v1/{parent}/debugsessions apigee.organizations.environments.apis.revisions.debugsessions.create debugsessionsCreate",
  "GET /v1/{parent}/deployments apigee.organizations.sharedflows.revisions.deployments.list sharedflowsRevisionsDeploymentsList",
  "GET /v1/{parent}/developers apigee.organizations.developers.list developersList",
  "POST /v1/{parent}/developers apigee.organizations.developers.create developersCreate",
  "GET /v1/{parent}/endpointAttachments apigee.organizations.endpointAttachments.list endpointAttachmentsList",
  "POST /v1/{parent}/endpointAttachments apigee.organizations.endpointAttachments.create endpointAttachmentsCreate",
  "GET /v1/{parent}/entries apigee.organizations.keyvaluemaps.entries.list keyvaluemapsEntriesList",
  "POST /v1/{parent}/entries apigee.organizations.keyvaluemaps.entries.create keyvaluemapsEntriesCreate",
  "GET /v1/{parent}/envgroups apigee.organizations.envgroups.list envgroupsList",
  "POST /v1/{parent}/envgroups apigee.organizations.envgroups.create envgroupsCreate",
  "POST /v1/{parent}/environments apigee.organizations.securityProfiles.environments.create securityProfilesEnvironmentsCreate",
  "GET /v1/{parent}/hostQueries apigee.organizations.hostQueries.list hostQueriesList",
  "POST /v1/{parent}/hostQueries apigee.organizations.hostQueries.create hostQueriesCreate",
  "GET /v1/{parent}/hostSecurityReports apigee.organizations.hostSecurityReports.list hostSecurityReportsList",
  "POST /v1/{parent}/hostSecurityReports apigee.organizations.hostSecurityReports.create hostSecurityReportsCreate",
  "GET /v1/{parent}/instances apigee.organizations.instances.list instancesList",
  "POST /v1/{parent}/instances apigee.organizations.instances.create instancesCreate",
  "POST /v1/{parent}/keys apigee.organizations.developers.apps.keys.create developerAppKeysCreate",
  "POST /v1/{parent}/keys/create apigee.organizations.developers.apps.keys.create.create developerAppKeysCreateCustom",
  "POST /v1/{parent}/keystores apigee.organizations.environments.keystores.create keystoresCreate",
  "POST /v1/{parent}/keyvaluemaps apigee.organizations.keyvaluemaps.create keyvaluemapsCreate",
  "GET /v1/{parent}/natAddresses apigee.organizations.instances.natAddresses.list natAddressesList",
  "POST /v1/{parent}/natAddresses apigee.organizations.instances.natAddresses.create natAddressesCreate",
  "GET /v1/{parent}/overrides apigee.organizations.environments.traceConfig.overrides.list traceConfigOverridesList",
  "POST /v1/{parent}/overrides apigee.organizations.environments.traceConfig.overrides.create traceConfigOverridesCreate",
  "GET /v1/{parent}/queries apigee.organizations.environments.queries.list queriesList",
  "POST /v1/{parent}/queries apigee.organizations.environments.queries.create queriesCreate",
  "GET /v1/{parent}/rateplans apigee.organizations.apiproducts.rateplans.list rateplansList",
  "POST /v1/{parent}/rateplans apigee.organizations.apiproducts.rateplans.create rateplansCreate",
  "POST /v1/{parent}/references apigee.organizations.environments.references.create referencesCreate",
  "GET /v1/{parent}/reports apigee.organizations.reports.list reportsList",
  "POST /v1/{parent}/reports apigee.organizations.reports.create reportsCreate",
  "GET /v1/{parent}/resourcefiles apigee.organizations.environments.resourcefiles.list resourcefilesList",
  "POST /v1/{parent}/resourcefiles apigee.organizations.environments.resourcefiles.create resourcefilesCreate",
  "GET /v1/{parent}/resourcefiles/{type} apigee.organizations.environments.resourcefiles.listEnvironmentResources resourcefilesListEnvironmentResources",
  "DELETE /v1/{parent}/resourcefiles/{type}/{name} apigee.organizations.environments.resourcefiles.delete resourcefilesDelete",
  "GET /v1/{parent}/resourcefiles/{type}/{name} apigee.organizations.environments.resourcefiles.get resourcefilesGet",
  "PUT /v1/{parent}/resourcefiles/{type}/{name} apigee.organizations.environments.resourcefiles.update resourcefilesUpdate",
  "GET /v1/{parent}/securityActions apigee.organizations.environments.securityActions.list securityActionsList",
  "POST /v1/{parent}/securityActions apigee.organizations.environments.securityActions.create securityActionsCreate",
  "GET /v1/{parent}/securityIncidents apigee.organizations.environments.securityIncidents.list securityIncidentsList",
  "POST /v1/{parent}/securityIncidents:batchUpdate apigee.organizations.environments.securityIncidents.batchUpdate securityIncidentsBatchUpdate",
  "GET /v1/{parent}/securityProfiles apigee.organizations.securityProfiles.list securityProfilesList",
  "POST /v1/{parent}/securityProfiles apigee.organizations.securityProfiles.create securityProfilesCreate",
  "GET /v1/{parent}/securityReports apigee.organizations.environments.securityReports.list securityReportsList",
  "POST /v1/{parent}/securityReports apigee.organizations.environments.securityReports.create securityReportsCreate",
  "GET /v1/{parent}/sharedflows apigee.organizations.sharedflows.list sharedflowsList",
  "POST /v1/{parent}/sharedflows apigee.organizations.sharedflows.create sharedflowsCreate",
  "GET /v1/{parent}/subscriptions apigee.organizations.developers.subscriptions.list subscriptionsList",
  "POST /v1/{parent}/subscriptions apigee.organizations.developers.subscriptions.create subscriptionsCreate",
  "POST /v1/{parent}/targetservers apigee.organizations.environments.targetservers.create targetserversCreate",
  "POST /v1/{parent}:subscribe apigee.organizations.environments.subscribe environmentsSubscribe",
  "POST /v1/{parent}:unsubscribe apigee.organizations.environments.unsubscribe environmentsUnsubscribe",
  "POST /v1/{profileEnvironment}:computeEnvironmentScores apigee.organizations.securityProfiles.environments.computeEnvironmentScores securityProfilesEnvironmentsComputeEnvironmentScores",
  "POST /v1/{project}:provisionOrganization apigee.projects.provisionOrganization projectsProvisionOrganization",
  "GET /v1/{resource}:getIamPolicy apigee.organizations.environments.getIamPolicy environmentsGetIamPolicy",
  "POST /v1/{resource}:setIamPolicy apigee.organizations.environments.setIamPolicy environmentsSetIamPolicy",
  "POST /v1/{resource}:testIamPermissions apigee.organizations.environments.testIamPermissions environmentsTestIamPermissions",
] as const;

interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly name: string;
}

const ROUTES: readonly Route[] = ROUTE_DEFS.map((line) => {
  const [method, path, operationId, name] = line.split(" ");
  return {
    method: method ?? "",
    path: path ?? "",
    operationId: operationId ?? "",
    name: name ?? "",
  };
});

/** Every operation defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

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

/** Path and query values accepted by a generated endpoint method. */
export type EndpointParams = Record<string, QueryValue>;

/** Signature shared by every generated endpoint method. */
export type RouteMethod = (params?: EndpointParams, options?: RequestOptions) => Promise<JsonBody>;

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

type LastWord<S extends string> = S extends `${string} ${infer Rest}` ? LastWord<Rest> : S;

/** Method names declared by the route table. */
type RouteName = LastWord<(typeof ROUTE_DEFS)[number]>;

/** Transport core: URL building, retries, timeouts and JSON handling. */
class Transport {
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
}

/**
 * Typed client for the Apigee API: one method per OpenAPI operation, all
 * forwarding to {@link Transport.request}.
 *
 * @example
 * const client = new ApigeeClient({ accessToken: token });
 * const orgs = await client.organizationsList({ parent: "organizations" });
 */
export type ApigeeClient = Transport & { readonly [K in RouteName]: RouteMethod };

/** Constructor of {@link ApigeeClient}. */
export const ApigeeClient = Transport as unknown as new (options?: ClientOptions) => ApigeeClient;

for (const route of ROUTES) {
  Object.defineProperty(Transport.prototype, route.name, {
    value(this: Transport, params: EndpointParams = {}, options: RequestOptions = {}) {
      return this.request(route.method, route.path, params, options);
    },
    writable: true,
    configurable: true,
  });
}

/** Convenience factory mirroring `new ApigeeClient(options)`. */
export function createClient(options: ClientOptions = {}): ApigeeClient {
  return new ApigeeClient(options);
}
