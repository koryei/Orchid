/**
 * Zero-dependency TypeScript SDK for the Application Integration API
 * (`apisguru-apis-googleapis.com-integrations-v1alpha-openapi`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is dispatched from one compact route table, so the minified
 * gzipped bundle stays far below the 15 KB budget.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a request parameter. */
export type ParamValue = QueryValue | readonly string[] | JsonObject;

/** Parameters of one SDK call: query fields, path parameters and an optional `body`. */
export type Params = Record<string, ParamValue | undefined>;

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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

/** `[method, path, operationId, extra query fields]`; no fourth entry means no query string. */
type Op = readonly [method: string, path: string, operationId: string, query?: string];

/** Query fields shared by every Google API operation. */
const COMMON = "access_token,alt,callback,fields,key,oauth_token,prettyPrint,quotaUser,upload_protocol,uploadType,$.xgafv";

/** Query fields whose SDK parameter name is not a plain camel-case conversion. */
const ALIAS: Record<string, string> = {
  access_token: "accessToken",
  oauth_token: "oauthToken",
  upload_protocol: "uploadProtocol",
  "$.xgafv": "xgafv",
};

const OPS: readonly Op[] = [
  [
    "GET",
    "/v1alpha/callback:generateToken",
    "integrations.callback.generateToken",
    "code,gcpProjectId,product,redirectUri,state",
  ],
  ["GET", "/v1alpha/connectorPlatformRegions:enumerate", "integrations.connectorPlatformRegions.enumerate", ""],
  [
    "POST",
    "/v1alpha/{integrationVersion}:takeoverEditLock",
    "integrations.projects.locations.products.integrations.versions.takeoverEditLock",
  ],
  ["DELETE", "/v1alpha/{name}", "integrations.projects.locations.sfdcInstances.sfdcChannels.delete", ""],
  ["GET", "/v1alpha/{name}", "integrations.projects.locations.sfdcInstances.sfdcChannels.get", ""],
  [
    "PATCH",
    "/v1alpha/{name}",
    "integrations.projects.locations.sfdcInstances.sfdcChannels.patch",
    "updateMask,clientCertificate.passphrase,clientCertificate.sslCertificate",
  ],
  ["POST", "/v1alpha/{name}:cancel", "integrations.projects.locations.products.integrations.executions.cancel"],
  [
    "GET",
    "/v1alpha/{name}:download",
    "integrations.projects.locations.products.integrations.versions.download",
    "fileFormat",
  ],
  ["POST", "/v1alpha/{name}:execute", "integrations.projects.locations.products.integrations.execute"],
  ["POST", "/v1alpha/{name}:executeEvent", "integrations.projects.locations.integrations.executeEvent"],
  [
    "POST",
    "/v1alpha/{name}:lift",
    "integrations.projects.locations.products.integrations.executions.suspensions.lift",
  ],
  ["POST", "/v1alpha/{name}:publish", "integrations.projects.locations.products.integrations.versions.publish"],
  [
    "POST",
    "/v1alpha/{name}:resolve",
    "integrations.projects.locations.products.integrations.executions.suspensions.resolve",
  ],
  ["POST", "/v1alpha/{name}:schedule", "integrations.projects.locations.products.integrations.schedule"],
  [
    "POST",
    "/v1alpha/{name}:unpublish",
    "integrations.projects.locations.products.integrations.versions.unpublish",
  ],
  ["POST", "/v1alpha/{parent}/appsScriptProjects", "integrations.projects.locations.appsScriptProjects.create"],
  ["POST", "/v1alpha/{parent}/appsScriptProjects:link", "integrations.projects.locations.appsScriptProjects.link"],
  [
    "GET",
    "/v1alpha/{parent}/authConfigs",
    "integrations.projects.locations.products.authConfigs.list",
    "filter,pageSize,pageToken,readMask",
  ],
  [
    "POST",
    "/v1alpha/{parent}/authConfigs",
    "integrations.projects.locations.products.authConfigs.create",
    "clientCertificate.encryptedPrivateKey,clientCertificate.passphrase,clientCertificate.sslCertificate",
  ],
  [
    "GET",
    "/v1alpha/{parent}/certificates",
    "integrations.projects.locations.products.certificates.list",
    "filter,pageSize,pageToken,readMask",
  ],
  ["POST", "/v1alpha/{parent}/certificates", "integrations.projects.locations.products.certificates.create"],
  [
    "GET",
    "/v1alpha/{parent}/connections",
    "integrations.projects.locations.connections.list",
    "filter,orderBy,pageSize,pageToken",
  ],
  [
    "GET",
    "/v1alpha/{parent}/executions",
    "integrations.projects.locations.products.integrations.executions.list",
    "filter,filterParams.customFilter,filterParams.endTime,filterParams.eventStatuses,filterParams.executionId,filterParams.parameterKey,filterParams.parameterPairKey,filterParams.parameterPairValue,filterParams.parameterType,filterParams.parameterValue,filterParams.startTime,filterParams.taskStatuses,filterParams.workflowName,orderBy,pageSize,pageToken,readMask,refreshAcl,truncateParams",
  ],
  [
    "GET",
    "/v1alpha/{parent}/integrations",
    "integrations.projects.locations.products.integrations.list",
    "filter,orderBy,pageSize,pageToken",
  ],
  [
    "GET",
    "/v1alpha/{parent}/runtimeActionSchemas",
    "integrations.projects.locations.connections.runtimeActionSchemas.list",
    "filter,pageSize,pageToken",
  ],
  [
    "GET",
    "/v1alpha/{parent}/runtimeEntitySchemas",
    "integrations.projects.locations.connections.runtimeEntitySchemas.list",
    "filter,pageSize,pageToken",
  ],
  [
    "GET",
    "/v1alpha/{parent}/sfdcChannels",
    "integrations.projects.locations.sfdcInstances.sfdcChannels.list",
    "filter,pageSize,pageToken,readMask",
  ],
  ["POST", "/v1alpha/{parent}/sfdcChannels", "integrations.projects.locations.sfdcInstances.sfdcChannels.create"],
  [
    "GET",
    "/v1alpha/{parent}/sfdcInstances",
    "integrations.projects.locations.sfdcInstances.list",
    "filter,pageSize,pageToken,readMask",
  ],
  ["POST", "/v1alpha/{parent}/sfdcInstances", "integrations.projects.locations.sfdcInstances.create"],
  [
    "GET",
    "/v1alpha/{parent}/suspensions",
    "integrations.projects.locations.products.integrations.executions.suspensions.list",
    "filter,orderBy,pageSize,pageToken",
  ],
  [
    "GET",
    "/v1alpha/{parent}/versions",
    "integrations.projects.locations.products.integrationtemplates.versions.list",
    "filter,pageSize,pageToken",
  ],
  [
    "POST",
    "/v1alpha/{parent}/versions",
    "integrations.projects.locations.products.integrationtemplates.versions.create",
    "newIntegration",
  ],
  [
    "POST",
    "/v1alpha/{parent}/versions:upload",
    "integrations.projects.locations.products.integrations.versions.upload",
  ],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://integrations.googleapis.com";
const RETRYABLE = [429, 502, 503, 504];

/** Map an API query field name (`filterParams.endTime`) to its SDK parameter name. */
function paramKey(name: string): string {
  return ALIAS[name] ?? name.replace(/\.(.)/g, (_match, char: string) => char.toUpperCase());
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Sanitize a path parameter. Google resource names are slash-separated
 * hierarchies (`projects/p/locations/l/...`), so each segment is validated
 * individually and traversal segments are rejected.
 */
function sanitizePathParam(value: ParamValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    const lowered = segment.toLowerCase();
    if (segment === "." || segment === ".." || lowered.includes("%2e") || segment.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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
 * Typed client for the Google Application Integration API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const regions = await client.integrationsConnectorPlatformRegionsEnumerate();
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

  /** `GET /v1alpha/callback:generateToken` */
  integrationsCallbackGenerateToken(params: Params = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call(0, params, options);
  }

  /** `GET /v1alpha/connectorPlatformRegions:enumerate` */
  integrationsConnectorPlatformRegionsEnumerate(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(1, params, options);
  }

  /** `POST /v1alpha/{integrationVersion}:takeoverEditLock` */
  integrationsProjectsLocationsProductsIntegrationsVersionsTakeoverEditLock(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(2, params, options);
  }

  /** `DELETE /v1alpha/{name}` */
  integrationsProjectsLocationsSfdcInstancesSfdcChannelsDelete(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(3, params, options);
  }

  /** `GET /v1alpha/{name}` */
  integrationsProjectsLocationsSfdcInstancesSfdcChannelsGet(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(4, params, options);
  }

  /** `PATCH /v1alpha/{name}` */
  integrationsProjectsLocationsSfdcInstancesSfdcChannelsPatch(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(5, params, options);
  }

  /** `POST /v1alpha/{name}:cancel` */
  integrationsProjectsLocationsProductsIntegrationsExecutionsCancel(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(6, params, options);
  }

  /** `GET /v1alpha/{name}:download` */
  integrationsProjectsLocationsProductsIntegrationsVersionsDownload(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(7, params, options);
  }

  /** `POST /v1alpha/{name}:execute` */
  integrationsProjectsLocationsProductsIntegrationsExecute(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(8, params, options);
  }

  /** `POST /v1alpha/{name}:executeEvent` */
  integrationsProjectsLocationsIntegrationsExecuteEvent(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(9, params, options);
  }

  /** `POST /v1alpha/{name}:lift` */
  integrationsProjectsLocationsProductsIntegrationsExecutionsSuspensionsLift(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(10, params, options);
  }

  /** `POST /v1alpha/{name}:publish` */
  integrationsProjectsLocationsProductsIntegrationsVersionsPublish(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(11, params, options);
  }

  /** `POST /v1alpha/{name}:resolve` */
  integrationsProjectsLocationsProductsIntegrationsExecutionsSuspensionsResolve(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(12, params, options);
  }

  /** `POST /v1alpha/{name}:schedule` */
  integrationsProjectsLocationsProductsIntegrationsSchedule(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(13, params, options);
  }

  /** `POST /v1alpha/{name}:unpublish` */
  integrationsProjectsLocationsProductsIntegrationsVersionsUnpublish(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(14, params, options);
  }

  /** `POST /v1alpha/{parent}/appsScriptProjects` */
  integrationsProjectsLocationsAppsScriptProjectsCreate(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(15, params, options);
  }

  /** `POST /v1alpha/{parent}/appsScriptProjects:link` */
  integrationsProjectsLocationsAppsScriptProjectsLink(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(16, params, options);
  }

  /** `GET /v1alpha/{parent}/authConfigs` */
  integrationsProjectsLocationsProductsAuthConfigsList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(17, params, options);
  }

  /** `POST /v1alpha/{parent}/authConfigs` */
  integrationsProjectsLocationsProductsAuthConfigsCreate(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(18, params, options);
  }

  /** `GET /v1alpha/{parent}/certificates` */
  integrationsProjectsLocationsProductsCertificatesList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(19, params, options);
  }

  /** `POST /v1alpha/{parent}/certificates` */
  integrationsProjectsLocationsProductsCertificatesCreate(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(20, params, options);
  }

  /** `GET /v1alpha/{parent}/connections` */
  integrationsProjectsLocationsConnectionsList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(21, params, options);
  }

  /** `GET /v1alpha/{parent}/executions` */
  integrationsProjectsLocationsProductsIntegrationsExecutionsList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(22, params, options);
  }

  /** `GET /v1alpha/{parent}/integrations` */
  integrationsProjectsLocationsProductsIntegrationsList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(23, params, options);
  }

  /** `GET /v1alpha/{parent}/runtimeActionSchemas` */
  integrationsProjectsLocationsConnectionsRuntimeActionSchemasList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(24, params, options);
  }

  /** `GET /v1alpha/{parent}/runtimeEntitySchemas` */
  integrationsProjectsLocationsConnectionsRuntimeEntitySchemasList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(25, params, options);
  }

  /** `GET /v1alpha/{parent}/sfdcChannels` */
  integrationsProjectsLocationsSfdcInstancesSfdcChannelsList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(26, params, options);
  }

  /** `POST /v1alpha/{parent}/sfdcChannels` */
  integrationsProjectsLocationsSfdcInstancesSfdcChannelsCreate(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(27, params, options);
  }

  /** `GET /v1alpha/{parent}/sfdcInstances` */
  integrationsProjectsLocationsSfdcInstancesList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(28, params, options);
  }

  /** `POST /v1alpha/{parent}/sfdcInstances` */
  integrationsProjectsLocationsSfdcInstancesCreate(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(29, params, options);
  }

  /** `GET /v1alpha/{parent}/suspensions` */
  integrationsProjectsLocationsProductsIntegrationsExecutionsSuspensionsList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(30, params, options);
  }

  /** `GET /v1alpha/{parent}/versions` */
  integrationsProjectsLocationsProductsIntegrationtemplatesVersionsList(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(31, params, options);
  }

  /** `POST /v1alpha/{parent}/versions` */
  integrationsProjectsLocationsProductsIntegrationtemplatesVersionsCreate(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(32, params, options);
  }

  /** `POST /v1alpha/{parent}/versions:upload` */
  integrationsProjectsLocationsProductsIntegrationsVersionsUpload(
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.call(33, params, options);
  }

  /** Table-driven dispatch shared by every endpoint method. */
  private call(index: number, params: Params, options: RequestOptions): Promise<JsonObject> {
    const op = OPS[index];
    if (!op) {
      throw new Error(`Unknown operation: ${index}`);
    }
    const [method, path, , spec] = op;
    const query: Record<string, QueryValue> = {};
    for (const name of spec === undefined ? [] : `${COMMON},${spec}`.split(",").filter(Boolean)) {
      const key = paramKey(name);
      const value = params[key];
      const resolved = name === "key" && (value === undefined || value === null) ? this.apiKey : value;
      query[name] = Array.isArray(resolved) ? resolved.join(",") : (resolved as QueryValue);
    }
    const resolvedPath = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    return this.send(method, resolvedPath, this.buildUrl(resolvedPath, query), params["body"], options);
  }

  private async send(
    method: string,
    path: string,
    url: URL,
    body: ParamValue | undefined,
    options: RequestOptions
  ): Promise<JsonObject> {
    for (let attempt = 0; ; attempt += 1) {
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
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
          return parsed as JsonObject;
        }
        if (attempt < this.maxRetries && RETRYABLE.includes(response.status)) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
