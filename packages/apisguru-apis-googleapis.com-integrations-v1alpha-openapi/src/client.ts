/**
 * Zero-dependency TypeScript SDK for the Application Integration API
 * (`apisguru-apis-googleapis.com-integrations-v1alpha-openapi`).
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
  { method: "GET", path: "/v1alpha/callback:generateToken", operationId: "integrations.callback.generateToken" },
  {
    method: "GET",
    path: "/v1alpha/connectorPlatformRegions:enumerate",
    operationId: "integrations.connectorPlatformRegions.enumerate",
  },
  {
    method: "POST",
    path: "/v1alpha/{integrationVersion}:takeoverEditLock",
    operationId: "integrations.projects.locations.products.integrations.versions.takeoverEditLock",
  },
  {
    method: "DELETE",
    path: "/v1alpha/{name}",
    operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.delete",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}",
    operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.get",
  },
  {
    method: "PATCH",
    path: "/v1alpha/{name}",
    operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.patch",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:cancel",
    operationId: "integrations.projects.locations.products.integrations.executions.cancel",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}:download",
    operationId: "integrations.projects.locations.products.integrations.versions.download",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:execute",
    operationId: "integrations.projects.locations.products.integrations.execute",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:executeEvent",
    operationId: "integrations.projects.locations.integrations.executeEvent",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:lift",
    operationId: "integrations.projects.locations.products.integrations.executions.suspensions.lift",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:publish",
    operationId: "integrations.projects.locations.products.integrations.versions.publish",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:resolve",
    operationId: "integrations.projects.locations.products.integrations.executions.suspensions.resolve",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:schedule",
    operationId: "integrations.projects.locations.products.integrations.schedule",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:unpublish",
    operationId: "integrations.projects.locations.products.integrations.versions.unpublish",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/appsScriptProjects",
    operationId: "integrations.projects.locations.appsScriptProjects.create",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/appsScriptProjects:link",
    operationId: "integrations.projects.locations.appsScriptProjects.link",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/authConfigs",
    operationId: "integrations.projects.locations.products.authConfigs.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/authConfigs",
    operationId: "integrations.projects.locations.products.authConfigs.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/certificates",
    operationId: "integrations.projects.locations.products.certificates.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/certificates",
    operationId: "integrations.projects.locations.products.certificates.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/connections",
    operationId: "integrations.projects.locations.connections.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/executions",
    operationId: "integrations.projects.locations.products.integrations.executions.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/integrations",
    operationId: "integrations.projects.locations.products.integrations.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/runtimeActionSchemas",
    operationId: "integrations.projects.locations.connections.runtimeActionSchemas.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/runtimeEntitySchemas",
    operationId: "integrations.projects.locations.connections.runtimeEntitySchemas.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/sfdcChannels",
    operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/sfdcChannels",
    operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/sfdcInstances",
    operationId: "integrations.projects.locations.sfdcInstances.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/sfdcInstances",
    operationId: "integrations.projects.locations.sfdcInstances.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/suspensions",
    operationId: "integrations.projects.locations.products.integrations.executions.suspensions.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/versions",
    operationId: "integrations.projects.locations.products.integrationtemplates.versions.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/versions",
    operationId: "integrations.projects.locations.products.integrationtemplates.versions.create",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/versions:upload",
    operationId: "integrations.projects.locations.products.integrations.versions.upload",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload returned by the API. */
export type JsonObject = Record<string, unknown>;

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

const DEFAULT_BASE_URL = "https://integrations.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
function sanitizePathParam(value: string | number | boolean): string {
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
  async integrationsCallbackGenerateToken(
    params: {
      code?: QueryValue;
      gcpProjectId?: QueryValue;
      product?: QueryValue;
      redirectUri?: QueryValue;
      state?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/callback:generateToken",
      {
        code: params.code,
        gcpProjectId: params.gcpProjectId,
        product: params.product,
        redirectUri: params.redirectUri,
        state: params.state,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options
    );
  }

  /** `GET /v1alpha/connectorPlatformRegions:enumerate` */
  async integrationsConnectorPlatformRegionsEnumerate(
    params: {
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/connectorPlatformRegions:enumerate",
      {
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options
    );
  }

  /** `POST /v1alpha/{integrationVersion}:takeoverEditLock` */
  async integrationsProjectsLocationsProductsIntegrationsVersionsTakeoverEditLock(
    params: { integrationVersion: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{integrationVersion}:takeoverEditLock",
      {},
      options,
      { integrationVersion: params.integrationVersion },
      params.body
    );
  }

  /** `DELETE /v1alpha/{name}` */
  async integrationsProjectsLocationsSfdcInstancesSfdcChannelsDelete(
    params: {
      name: string;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "/v1alpha/{name}",
      {
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { name: params.name }
    );
  }

  /** `GET /v1alpha/{name}` */
  async integrationsProjectsLocationsSfdcInstancesSfdcChannelsGet(
    params: {
      name: string;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{name}",
      {
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { name: params.name }
    );
  }

  /** `PATCH /v1alpha/{name}` */
  async integrationsProjectsLocationsSfdcInstancesSfdcChannelsPatch(
    params: {
      name: string;
      body?: JsonObject;
      updateMask?: QueryValue;
      clientCertificatePassphrase?: QueryValue;
      clientCertificateSslCertificate?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/v1alpha/{name}",
      {
        updateMask: params.updateMask,
        "clientCertificate.passphrase": params.clientCertificatePassphrase,
        "clientCertificate.sslCertificate": params.clientCertificateSslCertificate,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { name: params.name },
      params.body
    );
  }

  /** `POST /v1alpha/{name}:cancel` */
  async integrationsProjectsLocationsProductsIntegrationsExecutionsCancel(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{name}:cancel", {}, options, { name: params.name }, params.body);
  }

  /** `GET /v1alpha/{name}:download` */
  async integrationsProjectsLocationsProductsIntegrationsVersionsDownload(
    params: {
      name: string;
      fileFormat?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{name}:download",
      {
        fileFormat: params.fileFormat,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { name: params.name }
    );
  }

  /** `POST /v1alpha/{name}:execute` */
  async integrationsProjectsLocationsProductsIntegrationsExecute(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{name}:execute", {}, options, { name: params.name }, params.body);
  }

  /** `POST /v1alpha/{name}:executeEvent` */
  async integrationsProjectsLocationsIntegrationsExecuteEvent(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{name}:executeEvent",
      {},
      options,
      { name: params.name },
      params.body
    );
  }

  /** `POST /v1alpha/{name}:lift` */
  async integrationsProjectsLocationsProductsIntegrationsExecutionsSuspensionsLift(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{name}:lift", {}, options, { name: params.name }, params.body);
  }

  /** `POST /v1alpha/{name}:publish` */
  async integrationsProjectsLocationsProductsIntegrationsVersionsPublish(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{name}:publish", {}, options, { name: params.name }, params.body);
  }

  /** `POST /v1alpha/{name}:resolve` */
  async integrationsProjectsLocationsProductsIntegrationsExecutionsSuspensionsResolve(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{name}:resolve", {}, options, { name: params.name }, params.body);
  }

  /** `POST /v1alpha/{name}:schedule` */
  async integrationsProjectsLocationsProductsIntegrationsSchedule(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{name}:schedule", {}, options, { name: params.name }, params.body);
  }

  /** `POST /v1alpha/{name}:unpublish` */
  async integrationsProjectsLocationsProductsIntegrationsVersionsUnpublish(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{name}:unpublish",
      {},
      options,
      { name: params.name },
      params.body
    );
  }

  /** `POST /v1alpha/{parent}/appsScriptProjects` */
  async integrationsProjectsLocationsAppsScriptProjectsCreate(
    params: { parent: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{parent}/appsScriptProjects",
      {},
      options,
      { parent: params.parent },
      params.body
    );
  }

  /** `POST /v1alpha/{parent}/appsScriptProjects:link` */
  async integrationsProjectsLocationsAppsScriptProjectsLink(
    params: { parent: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{parent}/appsScriptProjects:link",
      {},
      options,
      { parent: params.parent },
      params.body
    );
  }

  /** `GET /v1alpha/{parent}/authConfigs` */
  async integrationsProjectsLocationsProductsAuthConfigsList(
    params: {
      parent: string;
      filter?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      readMask?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/authConfigs",
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        readMask: params.readMask,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `POST /v1alpha/{parent}/authConfigs` */
  async integrationsProjectsLocationsProductsAuthConfigsCreate(
    params: {
      parent: string;
      body?: JsonObject;
      clientCertificateEncryptedPrivateKey?: QueryValue;
      clientCertificatePassphrase?: QueryValue;
      clientCertificateSslCertificate?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{parent}/authConfigs",
      {
        "clientCertificate.encryptedPrivateKey": params.clientCertificateEncryptedPrivateKey,
        "clientCertificate.passphrase": params.clientCertificatePassphrase,
        "clientCertificate.sslCertificate": params.clientCertificateSslCertificate,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent },
      params.body
    );
  }

  /** `GET /v1alpha/{parent}/certificates` */
  async integrationsProjectsLocationsProductsCertificatesList(
    params: {
      parent: string;
      filter?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      readMask?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/certificates",
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        readMask: params.readMask,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `POST /v1alpha/{parent}/certificates` */
  async integrationsProjectsLocationsProductsCertificatesCreate(
    params: { parent: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{parent}/certificates",
      {},
      options,
      { parent: params.parent },
      params.body
    );
  }

  /** `GET /v1alpha/{parent}/connections` */
  async integrationsProjectsLocationsConnectionsList(
    params: {
      parent: string;
      filter?: QueryValue;
      orderBy?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/connections",
      {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `GET /v1alpha/{parent}/executions` */
  async integrationsProjectsLocationsProductsIntegrationsExecutionsList(
    params: {
      parent: string;
      filter?: QueryValue;
      filterParamsCustomFilter?: QueryValue;
      filterParamsEndTime?: QueryValue;
      filterParamsEventStatuses?: readonly string[];
      filterParamsExecutionId?: QueryValue;
      filterParamsParameterKey?: QueryValue;
      filterParamsParameterPairKey?: QueryValue;
      filterParamsParameterPairValue?: QueryValue;
      filterParamsParameterType?: QueryValue;
      filterParamsParameterValue?: QueryValue;
      filterParamsStartTime?: QueryValue;
      filterParamsTaskStatuses?: readonly string[];
      filterParamsWorkflowName?: QueryValue;
      orderBy?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      readMask?: QueryValue;
      refreshAcl?: QueryValue;
      truncateParams?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/executions",
      {
        filter: params.filter,
        "filterParams.customFilter": params.filterParamsCustomFilter,
        "filterParams.endTime": params.filterParamsEndTime,
        "filterParams.eventStatuses": params.filterParamsEventStatuses?.join(","),
        "filterParams.executionId": params.filterParamsExecutionId,
        "filterParams.parameterKey": params.filterParamsParameterKey,
        "filterParams.parameterPairKey": params.filterParamsParameterPairKey,
        "filterParams.parameterPairValue": params.filterParamsParameterPairValue,
        "filterParams.parameterType": params.filterParamsParameterType,
        "filterParams.parameterValue": params.filterParamsParameterValue,
        "filterParams.startTime": params.filterParamsStartTime,
        "filterParams.taskStatuses": params.filterParamsTaskStatuses?.join(","),
        "filterParams.workflowName": params.filterParamsWorkflowName,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        readMask: params.readMask,
        refreshAcl: params.refreshAcl,
        truncateParams: params.truncateParams,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `GET /v1alpha/{parent}/integrations` */
  async integrationsProjectsLocationsProductsIntegrationsList(
    params: {
      parent: string;
      filter?: QueryValue;
      orderBy?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/integrations",
      {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `GET /v1alpha/{parent}/runtimeActionSchemas` */
  async integrationsProjectsLocationsConnectionsRuntimeActionSchemasList(
    params: {
      parent: string;
      filter?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/runtimeActionSchemas",
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `GET /v1alpha/{parent}/runtimeEntitySchemas` */
  async integrationsProjectsLocationsConnectionsRuntimeEntitySchemasList(
    params: {
      parent: string;
      filter?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/runtimeEntitySchemas",
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `GET /v1alpha/{parent}/sfdcChannels` */
  async integrationsProjectsLocationsSfdcInstancesSfdcChannelsList(
    params: {
      parent: string;
      filter?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      readMask?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/sfdcChannels",
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        readMask: params.readMask,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `POST /v1alpha/{parent}/sfdcChannels` */
  async integrationsProjectsLocationsSfdcInstancesSfdcChannelsCreate(
    params: { parent: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{parent}/sfdcChannels",
      {},
      options,
      { parent: params.parent },
      params.body
    );
  }

  /** `GET /v1alpha/{parent}/sfdcInstances` */
  async integrationsProjectsLocationsSfdcInstancesList(
    params: {
      parent: string;
      filter?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      readMask?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/sfdcInstances",
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        readMask: params.readMask,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `POST /v1alpha/{parent}/sfdcInstances` */
  async integrationsProjectsLocationsSfdcInstancesCreate(
    params: { parent: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{parent}/sfdcInstances",
      {},
      options,
      { parent: params.parent },
      params.body
    );
  }

  /** `GET /v1alpha/{parent}/suspensions` */
  async integrationsProjectsLocationsProductsIntegrationsExecutionsSuspensionsList(
    params: {
      parent: string;
      filter?: QueryValue;
      orderBy?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/suspensions",
      {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `GET /v1alpha/{parent}/versions` */
  async integrationsProjectsLocationsProductsIntegrationtemplatesVersionsList(
    params: {
      parent: string;
      filter?: QueryValue;
      pageSize?: QueryValue;
      pageToken?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/v1alpha/{parent}/versions",
      {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent }
    );
  }

  /** `POST /v1alpha/{parent}/versions` */
  async integrationsProjectsLocationsProductsIntegrationtemplatesVersionsCreate(
    params: {
      parent: string;
      body?: JsonObject;
      newIntegration?: QueryValue;
      accessToken?: QueryValue;
      alt?: QueryValue;
      callback?: QueryValue;
      fields?: QueryValue;
      key?: QueryValue;
      oauthToken?: QueryValue;
      prettyPrint?: QueryValue;
      quotaUser?: QueryValue;
      uploadProtocol?: QueryValue;
      uploadType?: QueryValue;
      xgafv?: QueryValue;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{parent}/versions",
      {
        newIntegration: params.newIntegration,
        access_token: params.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
        "$.xgafv": params.xgafv,
      },
      options,
      { parent: params.parent },
      params.body
    );
  }

  /** `POST /v1alpha/{parent}/versions:upload` */
  async integrationsProjectsLocationsProductsIntegrationsVersionsUpload(
    params: { parent: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1alpha/{parent}/versions:upload",
      {},
      options,
      { parent: params.parent },
      params.body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    pathParams?: Record<string, string | number | boolean>,
    body?: unknown
  ): Promise<T> {
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const url = this.buildUrl(resolved, query);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
