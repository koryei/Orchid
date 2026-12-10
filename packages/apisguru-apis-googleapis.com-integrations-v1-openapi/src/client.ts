/**
 * Zero-dependency TypeScript SDK for the Google Application Integration API v1
 * (`integrations.googleapis.com`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-integrations-v1-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON value of unknown shape returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object returned by (or sent to) the API. */
export type JsonObject = { [key: string]: JsonValue };

/** Scalar query parameter values accepted by the transport. */
export type QueryValue = string | number | boolean | undefined | ReadonlyArray<string | number | boolean>;

/** Configuration for {@link IntegrationsClient}. */
export interface IntegrationsClientOptions {
  /** API root, defaults to `https://integrations.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** Async OAuth access token supplier, invoked before every request. */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values for `{placeholder}` path segments. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; `undefined` values are omitted. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Per-request headers. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class IntegrationsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IntegrationsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://integrations.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("\\") || raw.includes("://")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof IntegrationsApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Application Integration API v1. */
export class IntegrationsClient {
  readonly baseUrl: string;
  private readonly accessToken?: string;
  private readonly getAccessToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: IntegrationsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof IntegrationsApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.accessToken ?? (this.getAccessToken ? await this.getAccessToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new IntegrationsApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `GET /v1/callback:generateToken` - Exchanges an auth code for tokens. */
  callbackGenerateToken(
    params: { code?: string; gcpProjectId?: string; product?: string; redirectUri?: string; state?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/callback:generateToken", {
      query: {
        code: params.code,
        gcpProjectId: params.gcpProjectId,
        product: params.product,
        redirectUri: params.redirectUri,
        state: params.state,
      },
    });
  }

  /** `GET /v1/connectorPlatformRegions:enumerate` - Lists provisioned connector regions. */
  connectorPlatformRegionsEnumerate(): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/connectorPlatformRegions:enumerate");
  }

  /** `POST /v1/{integrationVersion}:takeoverEditLock` - Takes over the draft edit lock. */
  takeoverEditLock(integrationVersion: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{integrationVersion}:takeoverEditLock", {
      pathParams: { integrationVersion },
      body,
    });
  }

  /** `DELETE /v1/{name}` - Deletes an SFDC channel. */
  deleteSfdcChannel(name: string): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { pathParams: { name } });
  }

  /** `GET /v1/{name}` - Gets an SFDC channel. */
  getSfdcChannel(name: string): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}", { pathParams: { name } });
  }

  /** `PATCH /v1/{name}` - Updates an SFDC channel. */
  patchSfdcChannel(
    name: string,
    body?: unknown,
    query: {
      updateMask?: string;
      clientCertificatePassphrase?: string;
      clientCertificateSslCertificate?: string;
    } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/{name}", {
      pathParams: { name },
      body,
      query: {
        updateMask: query.updateMask,
        "clientCertificate.passphrase": query.clientCertificatePassphrase,
        "clientCertificate.sslCertificate": query.clientCertificateSslCertificate,
      },
    });
  }

  /** `POST /v1/{name}:cancel` - Cancels an execution. */
  cancelExecution(name: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:cancel", { pathParams: { name }, body });
  }

  /** `GET /v1/{name}:download` - Downloads an integration version. */
  downloadIntegrationVersion(name: string, fileFormat?: string): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}:download", {
      pathParams: { name },
      query: { fileFormat },
    });
  }

  /** `POST /v1/{name}:execute` - Executes an integration synchronously. */
  executeIntegration(name: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:execute", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:lift` - Lifts a suspension. */
  liftSuspension(name: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:lift", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:publish` - Publishes an integration version. */
  publishIntegrationVersion(name: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:publish", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:resolve` - Resolves one or more suspensions. */
  resolveSuspension(name: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:resolve", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:schedule` - Schedules an integration execution. */
  scheduleIntegration(name: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:schedule", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:test` - Executes a draft integration. */
  testIntegration(name: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:test", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:unpublish` - Unpublishes (snapshots) an active version. */
  unpublishIntegrationVersion(name: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:unpublish", { pathParams: { name }, body });
  }

  /** `POST /v1/{parent}/appsScriptProjects` - Creates an Apps Script project. */
  createAppsScriptProject(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/appsScriptProjects", { pathParams: { parent }, body });
  }

  /** `POST /v1/{parent}/appsScriptProjects:link` - Links an Apps Script project. */
  linkAppsScriptProject(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/appsScriptProjects:link", { pathParams: { parent }, body });
  }

  /** `GET /v1/{parent}/authConfigs` - Lists auth configs. */
  listAuthConfigs(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string; readMask?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/authConfigs", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/authConfigs` - Creates an auth config. */
  createAuthConfig(
    parent: string,
    body?: unknown,
    query: {
      clientCertificateEncryptedPrivateKey?: string;
      clientCertificatePassphrase?: string;
      clientCertificateSslCertificate?: string;
    } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/authConfigs", {
      pathParams: { parent },
      body,
      query: {
        "clientCertificate.encryptedPrivateKey": query.clientCertificateEncryptedPrivateKey,
        "clientCertificate.passphrase": query.clientCertificatePassphrase,
        "clientCertificate.sslCertificate": query.clientCertificateSslCertificate,
      },
    });
  }

  /** `GET /v1/{parent}/certificates` - Lists certificates. */
  listCertificates(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string; readMask?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/certificates", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/certificates` - Creates a certificate. */
  createCertificate(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/certificates", { pathParams: { parent }, body });
  }

  /** `GET /v1/{parent}/clientmetadata` - Gets client metadata for a project. */
  getClientMetadata(parent: string): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/clientmetadata", { pathParams: { parent } });
  }

  /** `GET /v1/{parent}/clients` - Gets the client configuration. */
  getClient(parent: string): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/clients", { pathParams: { parent } });
  }

  /** `POST /v1/{parent}/clients:deprovision` - Deprovisions a client project. */
  deprovisionClient(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/clients:deprovision", { pathParams: { parent }, body });
  }

  /** `POST /v1/{parent}/clients:provision` - Provisions a client project. */
  provisionClient(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/clients:provision", { pathParams: { parent }, body });
  }

  /** `POST /v1/{parent}/clients:switch` - Switches client encryption GMEK to CMEK. */
  switchClientEncryption(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/clients:switch", { pathParams: { parent }, body });
  }

  /** `POST /v1/{parent}/cloudFunctions` - Creates a Cloud Function project. */
  createCloudFunction(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/cloudFunctions", { pathParams: { parent }, body });
  }

  /** `GET /v1/{parent}/connections` - Lists connections. */
  listConnections(
    parent: string,
    query: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/connections", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/executions` - Lists integration executions. */
  listExecutions(
    parent: string,
    query: Record<string, QueryValue> = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/executions", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/integrations` - Lists integrations. */
  listIntegrations(
    parent: string,
    query: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/integrations", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/runtimeActionSchemas` - Lists runtime action schemas. */
  listRuntimeActionSchemas(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/runtimeActionSchemas", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/runtimeEntitySchemas` - Lists runtime entity schemas. */
  listRuntimeEntitySchemas(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/runtimeEntitySchemas", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/sfdcChannels` - Lists SFDC channels. */
  listSfdcChannels(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string; readMask?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/sfdcChannels", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/sfdcChannels` - Creates an SFDC channel. */
  createSfdcChannel(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/sfdcChannels", { pathParams: { parent }, body });
  }

  /** `GET /v1/{parent}/sfdcInstances` - Lists SFDC instances. */
  listSfdcInstances(
    parent: string,
    query: { filter?: string; pageSize?: number; pageToken?: string; readMask?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/sfdcInstances", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/sfdcInstances` - Creates an SFDC instance. */
  createSfdcInstance(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/sfdcInstances", { pathParams: { parent }, body });
  }

  /** `GET /v1/{parent}/suspensions` - Lists suspensions of an execution. */
  listSuspensions(
    parent: string,
    query: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/suspensions", { pathParams: { parent }, query });
  }

  /** `GET /v1/{parent}/versions` - Lists integration versions. */
  listIntegrationVersions(
    parent: string,
    query: {
      fieldMask?: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/versions", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/versions` - Creates an integration with a draft version. */
  createIntegrationVersion(
    parent: string,
    body?: unknown,
    query: { createSampleIntegrations?: boolean; newIntegration?: boolean } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/versions", {
      pathParams: { parent },
      body,
      query: { createSampleIntegrations: query.createSampleIntegrations, newIntegration: query.newIntegration },
    });
  }

  /** `POST /v1/{parent}/versions:upload` - Uploads an integration version. */
  uploadIntegrationVersion(parent: string, body?: unknown): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/versions:upload", { pathParams: { parent }, body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/callback:generateToken", operationId: "integrations.callback.generateToken" },
  { method: "GET", path: "/v1/connectorPlatformRegions:enumerate", operationId: "integrations.connectorPlatformRegions.enumerate" },
  { method: "POST", path: "/v1/{integrationVersion}:takeoverEditLock", operationId: "integrations.projects.locations.products.integrations.versions.takeoverEditLock" },
  { method: "DELETE", path: "/v1/{name}", operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.patch" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "integrations.projects.locations.products.integrations.executions.cancel" },
  { method: "GET", path: "/v1/{name}:download", operationId: "integrations.projects.locations.products.integrations.versions.download" },
  { method: "POST", path: "/v1/{name}:execute", operationId: "integrations.projects.locations.products.integrations.execute" },
  { method: "POST", path: "/v1/{name}:lift", operationId: "integrations.projects.locations.products.integrations.executions.suspensions.lift" },
  { method: "POST", path: "/v1/{name}:publish", operationId: "integrations.projects.locations.products.integrations.versions.publish" },
  { method: "POST", path: "/v1/{name}:resolve", operationId: "integrations.projects.locations.products.integrations.executions.suspensions.resolve" },
  { method: "POST", path: "/v1/{name}:schedule", operationId: "integrations.projects.locations.products.integrations.schedule" },
  { method: "POST", path: "/v1/{name}:test", operationId: "integrations.projects.locations.products.integrations.test" },
  { method: "POST", path: "/v1/{name}:unpublish", operationId: "integrations.projects.locations.products.integrations.versions.unpublish" },
  { method: "POST", path: "/v1/{parent}/appsScriptProjects", operationId: "integrations.projects.locations.appsScriptProjects.create" },
  { method: "POST", path: "/v1/{parent}/appsScriptProjects:link", operationId: "integrations.projects.locations.appsScriptProjects.link" },
  { method: "GET", path: "/v1/{parent}/authConfigs", operationId: "integrations.projects.locations.products.authConfigs.list" },
  { method: "POST", path: "/v1/{parent}/authConfigs", operationId: "integrations.projects.locations.products.authConfigs.create" },
  { method: "GET", path: "/v1/{parent}/certificates", operationId: "integrations.projects.locations.products.certificates.list" },
  { method: "POST", path: "/v1/{parent}/certificates", operationId: "integrations.projects.locations.products.certificates.create" },
  { method: "GET", path: "/v1/{parent}/clientmetadata", operationId: "integrations.projects.getClientmetadata" },
  { method: "GET", path: "/v1/{parent}/clients", operationId: "integrations.projects.locations.getClients" },
  { method: "POST", path: "/v1/{parent}/clients:deprovision", operationId: "integrations.projects.locations.clients.deprovision" },
  { method: "POST", path: "/v1/{parent}/clients:provision", operationId: "integrations.projects.locations.clients.provision" },
  { method: "POST", path: "/v1/{parent}/clients:switch", operationId: "integrations.projects.locations.clients.switch" },
  { method: "POST", path: "/v1/{parent}/cloudFunctions", operationId: "integrations.projects.locations.products.cloudFunctions.create" },
  { method: "GET", path: "/v1/{parent}/connections", operationId: "integrations.projects.locations.connections.list" },
  { method: "GET", path: "/v1/{parent}/executions", operationId: "integrations.projects.locations.products.integrations.executions.list" },
  { method: "GET", path: "/v1/{parent}/integrations", operationId: "integrations.projects.locations.products.integrations.list" },
  { method: "GET", path: "/v1/{parent}/runtimeActionSchemas", operationId: "integrations.projects.locations.connections.runtimeActionSchemas.list" },
  { method: "GET", path: "/v1/{parent}/runtimeEntitySchemas", operationId: "integrations.projects.locations.connections.runtimeEntitySchemas.list" },
  { method: "GET", path: "/v1/{parent}/sfdcChannels", operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.list" },
  { method: "POST", path: "/v1/{parent}/sfdcChannels", operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.create" },
  { method: "GET", path: "/v1/{parent}/sfdcInstances", operationId: "integrations.projects.locations.sfdcInstances.list" },
  { method: "POST", path: "/v1/{parent}/sfdcInstances", operationId: "integrations.projects.locations.sfdcInstances.create" },
  { method: "GET", path: "/v1/{parent}/suspensions", operationId: "integrations.projects.locations.products.integrations.executions.suspensions.list" },
  { method: "GET", path: "/v1/{parent}/versions", operationId: "integrations.projects.locations.products.integrations.versions.list" },
  { method: "POST", path: "/v1/{parent}/versions", operationId: "integrations.projects.locations.products.integrations.versions.create" },
  { method: "POST", path: "/v1/{parent}/versions:upload", operationId: "integrations.projects.locations.products.integrations.versions.upload" },
];
