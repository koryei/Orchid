/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway API
 * (api-version 2023-03-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-34.json`.
 */
import {
  MAX_QUERY_VALUE_LENGTH,
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeKey,
  encodePathParameter,
  redactSecrets,
  redactUrl,
  sanitizePayload,
} from "./security";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** OAuth2 access token for the `user_impersonation` scope. */
  token?: string;
  /** Async access token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

/** Gateway key bundle returned by `Gateway_ListKeys`. */
export interface GatewayKeysContract {
  primary?: string;
  secondary?: string;
}

/** Gateway entity. */
export interface GatewayContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: {
    description?: string;
    locationData?: { name?: string; city?: string; district?: string; country?: string };
    provisioningState?: string;
  };
}

/** Hostname configuration of a gateway. */
export interface GatewayHostnameConfigurationContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: {
    hostname?: string;
    certificateId?: string;
    negotiateClientCertificate?: boolean;
    tls10Enabled?: boolean;
    tls11Enabled?: boolean;
    http2Enabled?: boolean;
  };
}

/** Certificate authority assignment for a gateway. */
export interface GatewayCertificateAuthorityContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: { isTrusted?: boolean };
}

/** API association payload used by `GatewayApi_CreateOrUpdate`. */
export interface AssociationContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: { provisioningState?: string };
}

/** API entity. */
export interface ApiContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: { displayName?: string; apiRevision?: string; path?: string; serviceUrl?: string };
}

/** Gateway key regeneration request. */
export interface GatewayKeyRegenerationRequestContract {
  keyType: "primary" | "secondary";
}

/** Gateway shared-access-token request. */
export interface GatewayTokenRequestContract {
  keyType: "primary" | "secondary";
  expiry?: string;
}

/** Gateway shared-access-token response. */
export interface GatewayTokenContract {
  value?: string;
}

/** Debug credential request. */
export interface GatewayListDebugCredentialsContract {
  apiId?: string;
  purposes?: string[];
  credentialsExpireAfter?: string;
}

/** Debug credentials response. */
export interface GatewayDebugCredentialsContract {
  clientCertificate?: string;
  clientCertificatePassword?: string;
  clientCertificateExpiration?: string;
}

/** Trace request. */
export interface GatewayListTraceContract {
  traceId?: string;
}

/** Trace response. */
export interface GatewayTraceContract {
  trace?: string;
}

/** Paged collection of gateways. */
export interface GatewayCollection {
  value?: GatewayContract[];
  nextLink?: string;
  count?: number;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-03-01-preview";

function encodePathValue(raw: string): string {
  return encodePathParameter(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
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
      assertSafeKey(key, "query parameter");
      assertSafeHeaderName(key);
      const text = String(value).replace(/[\r\n\u0000]/g, "");
      if (text.length > MAX_QUERY_VALUE_LENGTH) {
        throw new Error("Query parameter value exceeds the maximum supported length");
      }
      url.searchParams.set(key, text);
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
  if (err instanceof ApiManagementError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Query options shared by the paged collection operations. */
export interface ListQuery {
  filter?: string;
  top?: number;
  skip?: number;
  apiVersion?: string;
}

/** Typed client for the Azure API Management Gateway API. */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private pendingToken?: Promise<string | undefined>;

  constructor(options: ApiManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /**
   * Resolves the bearer token with a single-flight lock: concurrent requests
   * share one in-flight refresh instead of racing each other, while sequential
   * requests always observe a freshly refreshed token.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) return this.token;
    const supplier = this.getToken;
    if (!supplier) return undefined;
    if (!this.pendingToken) {
      this.pendingToken = Promise.resolve()
        .then(() => supplier())
        .finally(() => {
          this.pendingToken = undefined;
        });
    }
    return this.pendingToken;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query = { "api-version": this.apiVersion, ...(opts.query ?? {}) };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ApiManagementError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
      }
    }
    const bearer = await this.resolveToken();
    if (bearer) {
      headers.set("Authorization", assertSafeHeaderValue(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(sanitizePayload(opts.body));
      }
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
      const safeUrl = redactSecrets(redactUrl(url), bearer);
      const error = new ApiManagementError(`HTTP ${response.status} for ${method} ${safeUrl}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- gateway ------------------------------------------------------------

  /** `GET .../gateways` - Lists a collection of gateways registered with the service instance. */
  listGateways(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    query: ListQuery = {}
  ): Promise<GatewayCollection> {
    return this.request<GatewayCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways",
      { pathParams: { subscriptionId, resourceGroupName, serviceName }, query: { ...query } }
    );
  }

  /** `HEAD .../gateways/{gatewayId}` - Gets the entity state (ETag) version of the gateway. */
  async getGatewayEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string
  ): Promise<void> {
    await this.request<void>("HEAD", `${GATEWAY_PATH}/{gatewayId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
    });
  }

  /** `GET .../gateways/{gatewayId}` - Gets the details of the gateway. */
  getGateway(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>("GET", `${GATEWAY_PATH}/{gatewayId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
    });
  }

  /** `PUT .../gateways/{gatewayId}` - Creates or updates a gateway. */
  createOrUpdateGateway(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    body: GatewayContract,
    ifMatch?: string
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>("PUT", `${GATEWAY_PATH}/{gatewayId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
      body,
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
    });
  }

  /** `PATCH .../gateways/{gatewayId}` - Updates the details of the gateway. */
  updateGateway(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    body: GatewayContract,
    ifMatch: string
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>("PATCH", `${GATEWAY_PATH}/{gatewayId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
      body,
      headers: { "If-Match": ifMatch },
    });
  }

  /** `DELETE .../gateways/{gatewayId}` - Deletes the gateway. */
  async deleteGateway(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    ifMatch: string
  ): Promise<void> {
    await this.request<void>("DELETE", `${GATEWAY_PATH}/{gatewayId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
      headers: { "If-Match": ifMatch },
    });
  }

  /** `POST .../gateways/{gatewayId}/listKeys` - Retrieves gateway keys. */
  listGatewayKeys(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string
  ): Promise<GatewayKeysContract> {
    return this.request<GatewayKeysContract>("POST", `${GATEWAY_PATH}/{gatewayId}/listKeys`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
    });
  }

  /** `POST .../gateways/{gatewayId}/regenerateKey` - Regenerates a gateway key. */
  async regenerateGatewayKey(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    body: GatewayKeyRegenerationRequestContract
  ): Promise<void> {
    await this.request<void>("POST", `${GATEWAY_PATH}/{gatewayId}/regenerateKey`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
      body,
    });
  }

  /** `POST .../gateways/{gatewayId}/generateToken` - Gets the shared access authorization token. */
  generateGatewayToken(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    body: GatewayTokenRequestContract
  ): Promise<GatewayTokenContract> {
    return this.request<GatewayTokenContract>("POST", `${GATEWAY_PATH}/{gatewayId}/generateToken`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
      body,
    });
  }

  /** `POST .../gateways/{gatewayId}/invalidateDebugCredentials` - Invalidates all debug credentials. */
  async invalidateDebugCredentials(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string
  ): Promise<void> {
    await this.request<void>("POST", `${GATEWAY_PATH}/{gatewayId}/invalidateDebugCredentials`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
    });
  }

  /** `POST .../gateways/{gatewayId}/listDebugCredentials` - Creates new debug credentials. */
  listDebugCredentials(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    body: GatewayListDebugCredentialsContract
  ): Promise<GatewayDebugCredentialsContract> {
    return this.request<GatewayDebugCredentialsContract>("POST", `${GATEWAY_PATH}/{gatewayId}/listDebugCredentials`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
      body,
    });
  }

  /** `POST .../gateways/{gatewayId}/listTrace` - Fetches trace collected by the gateway. */
  listGatewayTrace(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    body: GatewayListTraceContract
  ): Promise<GatewayTraceContract> {
    return this.request<GatewayTraceContract>("POST", `${GATEWAY_PATH}/{gatewayId}/listTrace`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
      body,
    });
  }

  // ---- hostname configurations -------------------------------------------

  /** `GET .../gateways/{gatewayId}/hostnameConfigurations` - Lists hostname configurations. */
  listHostnameConfigurations(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    query: ListQuery = {}
  ): Promise<{ value?: GatewayHostnameConfigurationContract[]; nextLink?: string; count?: number }> {
    return this.request(
      "GET",
      `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations`,
      { pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId }, query: { ...query } }
    );
  }

  /** `HEAD .../hostnameConfigurations/{hcId}` - Checks the hostname configuration ETag. */
  async getHostnameConfigurationEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    hcId: string
  ): Promise<void> {
    await this.request<void>("HEAD", `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations/{hcId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, hcId },
    });
  }

  /** `GET .../hostnameConfigurations/{hcId}` - Gets a hostname configuration. */
  getHostnameConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    hcId: string
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>("GET", `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations/{hcId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, hcId },
    });
  }

  /** `PUT .../hostnameConfigurations/{hcId}` - Creates or updates a hostname configuration. */
  createOrUpdateHostnameConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    hcId: string,
    body: GatewayHostnameConfigurationContract,
    ifMatch?: string
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>("PUT", `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations/{hcId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, hcId },
      body,
      headers: ifMatch ? { "If-Match": ifMatch } : undefined,
    });
  }

  /** `DELETE .../hostnameConfigurations/{hcId}` - Deletes a hostname configuration. */
  async deleteHostnameConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    hcId: string,
    ifMatch: string
  ): Promise<void> {
    await this.request<void>("DELETE", `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations/{hcId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, hcId },
      headers: { "If-Match": ifMatch },
    });
  }

  // ---- gateway apis -------------------------------------------------------

  /** `GET .../gateways/{gatewayId}/apis` - Lists the APIs associated with a gateway. */
  listGatewayApis(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    query: ListQuery = {}
  ): Promise<{ value?: ApiContract[]; nextLink?: string; count?: number }> {
    return this.request("GET", `${GATEWAY_PATH}/{gatewayId}/apis`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
      query: { ...query },
    });
  }

  /** `HEAD .../gateways/{gatewayId}/apis/{apiId}` - Checks the gateway API association ETag. */
  async getGatewayApiEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    apiId: string
  ): Promise<void> {
    await this.request<void>("HEAD", `${GATEWAY_PATH}/{gatewayId}/apis/{apiId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, apiId },
    });
  }

  /** `PUT .../gateways/{gatewayId}/apis/{apiId}` - Adds an API to the gateway. */
  createOrUpdateGatewayApi(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    apiId: string,
    body: AssociationContract
  ): Promise<ApiContract> {
    return this.request<ApiContract>("PUT", `${GATEWAY_PATH}/{gatewayId}/apis/{apiId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, apiId },
      body,
    });
  }

  /** `DELETE .../gateways/{gatewayId}/apis/{apiId}` - Deletes an API from the gateway. */
  async deleteGatewayApi(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    apiId: string
  ): Promise<void> {
    await this.request<void>("DELETE", `${GATEWAY_PATH}/{gatewayId}/apis/{apiId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, apiId },
    });
  }

  // ---- certificate authorities -------------------------------------------

  /** `GET .../gateways/{gatewayId}/certificateAuthorities` - Lists certificate authorities. */
  listCertificateAuthorities(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    query: ListQuery = {}
  ): Promise<{ value?: GatewayCertificateAuthorityContract[]; nextLink?: string; count?: number }> {
    return this.request("GET", `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId },
      query: { ...query },
    });
  }

  /** `HEAD .../certificateAuthorities/{certificateId}` - Checks the certificate authority ETag. */
  async getCertificateAuthorityEntityTag(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    certificateId: string
  ): Promise<void> {
    await this.request<void>("HEAD", `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities/{certificateId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, certificateId },
    });
  }

  /** `GET .../certificateAuthorities/{certificateId}` - Gets the assigned certificate authority. */
  getCertificateAuthority(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    certificateId: string
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>(
      "GET",
      `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities/{certificateId}`,
      { pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, certificateId } }
    );
  }

  /** `PUT .../certificateAuthorities/{certificateId}` - Assigns a certificate as certificate authority. */
  createOrUpdateCertificateAuthority(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    certificateId: string,
    body: GatewayCertificateAuthorityContract,
    ifMatch?: string
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>(
      "PUT",
      `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities/{certificateId}`,
      {
        pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, certificateId },
        body,
        headers: ifMatch ? { "If-Match": ifMatch } : undefined,
      }
    );
  }

  /** `DELETE .../certificateAuthorities/{certificateId}` - Removes the certificate authority assignment. */
  async deleteCertificateAuthority(
    subscriptionId: string,
    resourceGroupName: string,
    serviceName: string,
    gatewayId: string,
    certificateId: string,
    ifMatch: string
  ): Promise<void> {
    await this.request<void>("DELETE", `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities/{certificateId}`, {
      pathParams: { subscriptionId, resourceGroupName, serviceName, gatewayId, certificateId },
      headers: { "If-Match": ifMatch },
    });
  }
}

const GATEWAY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways";

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: GATEWAY_PATH, operationId: "Gateway_ListByService" },
  { method: "HEAD", path: `${GATEWAY_PATH}/{gatewayId}`, operationId: "Gateway_GetEntityTag" },
  { method: "GET", path: `${GATEWAY_PATH}/{gatewayId}`, operationId: "Gateway_Get" },
  { method: "PUT", path: `${GATEWAY_PATH}/{gatewayId}`, operationId: "Gateway_CreateOrUpdate" },
  { method: "PATCH", path: `${GATEWAY_PATH}/{gatewayId}`, operationId: "Gateway_Update" },
  { method: "DELETE", path: `${GATEWAY_PATH}/{gatewayId}`, operationId: "Gateway_Delete" },
  { method: "POST", path: `${GATEWAY_PATH}/{gatewayId}/listKeys`, operationId: "Gateway_ListKeys" },
  { method: "POST", path: `${GATEWAY_PATH}/{gatewayId}/regenerateKey`, operationId: "Gateway_RegenerateKey" },
  { method: "POST", path: `${GATEWAY_PATH}/{gatewayId}/generateToken`, operationId: "Gateway_GenerateToken" },
  { method: "POST", path: `${GATEWAY_PATH}/{gatewayId}/invalidateDebugCredentials`, operationId: "Gateway_InvalidateDebugCredentials" },
  { method: "POST", path: `${GATEWAY_PATH}/{gatewayId}/listDebugCredentials`, operationId: "Gateway_ListDebugCredentials" },
  { method: "POST", path: `${GATEWAY_PATH}/{gatewayId}/listTrace`, operationId: "Gateway_ListTrace" },
  { method: "GET", path: `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations`, operationId: "GatewayHostnameConfiguration_ListByService" },
  { method: "HEAD", path: `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations/{hcId}`, operationId: "GatewayHostnameConfiguration_GetEntityTag" },
  { method: "GET", path: `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations/{hcId}`, operationId: "GatewayHostnameConfiguration_Get" },
  { method: "PUT", path: `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations/{hcId}`, operationId: "GatewayHostnameConfiguration_CreateOrUpdate" },
  { method: "DELETE", path: `${GATEWAY_PATH}/{gatewayId}/hostnameConfigurations/{hcId}`, operationId: "GatewayHostnameConfiguration_Delete" },
  { method: "GET", path: `${GATEWAY_PATH}/{gatewayId}/apis`, operationId: "GatewayApi_ListByService" },
  { method: "HEAD", path: `${GATEWAY_PATH}/{gatewayId}/apis/{apiId}`, operationId: "GatewayApi_GetEntityTag" },
  { method: "PUT", path: `${GATEWAY_PATH}/{gatewayId}/apis/{apiId}`, operationId: "GatewayApi_CreateOrUpdate" },
  { method: "DELETE", path: `${GATEWAY_PATH}/{gatewayId}/apis/{apiId}`, operationId: "GatewayApi_Delete" },
  { method: "GET", path: `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities`, operationId: "GatewayCertificateAuthority_ListByService" },
  { method: "HEAD", path: `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities/{certificateId}`, operationId: "GatewayCertificateAuthority_GetEntityTag" },
  { method: "GET", path: `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities/{certificateId}`, operationId: "GatewayCertificateAuthority_Get" },
  { method: "PUT", path: `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities/{certificateId}`, operationId: "GatewayCertificateAuthority_CreateOrUpdate" },
  { method: "DELETE", path: `${GATEWAY_PATH}/{gatewayId}/certificateAuthorities/{certificateId}`, operationId: "GatewayCertificateAuthority_Delete" },
];
