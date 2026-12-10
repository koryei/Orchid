/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway API
 * (`2021-04-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoint coverage is declared in {@link SDK_ENDPOINTS} with 100% parity
 * against
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-33.json`.
 */
import type {
  ApiCollection,
  ApiContract,
  AssociationContract,
  GatewayCertificateAuthorityCollection,
  GatewayCertificateAuthorityContract,
  GatewayCertificateAuthorityContractBody,
  GatewayCollection,
  GatewayContract,
  GatewayContractBody,
  GatewayHostnameConfigurationCollection,
  GatewayHostnameConfigurationContract,
  GatewayHostnameConfigurationContractBody,
  GatewayKeyRegenerationRequestContract,
  GatewayKeysContract,
  GatewayTokenContract,
  GatewayTokenRequestContract,
  ListQuery,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Azure Resource Manager endpoint used when no `baseUrl` is supplied. */
const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version shared by every operation of this document. */
const DEFAULT_API_VERSION = "2021-04-01-preview";

/** Resource scope shared by every operation of this document. */
const SCOPE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Gateway resource root. */
const GATEWAYS = `${SCOPE}/gateways`;

/** Configuration for {@link GatewayClient}. */
export interface GatewayClientOptions {
  /** Azure subscription identifier (path parameter `subscriptionId`). */
  subscriptionId: string;
  /** Resource group name (path parameter `resourceGroupName`). */
  resourceGroupName: string;
  /** API Management service name (path parameter `serviceName`). */
  serviceName: string;
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2021-04-01-preview`. */
  apiVersion?: string;
  /** Static bearer token. Prefer {@link GatewayClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Additional path parameter values beyond the client scope. */
  pathParams?: Record<string, string>;
  /** Query string values; `undefined` entries are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON body, raw string body, or already-encoded `BodyInit`. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** Entity tag metadata returned by the `HEAD` (GetEntityTag) operations. */
export interface EntityTag {
  readonly status: number;
  readonly etag: string | undefined;
}

/** Error thrown for any non-2xx response or transport failure. */
export class GatewayApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GatewayApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 5000;

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodeSegment(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n\u0000-\u001f]/.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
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
  if (err instanceof GatewayApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error && err.name !== "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface TransportResult<T> {
  status: number;
  etag: string | undefined;
  data: T;
}

/** Typed client for the Azure API Management Gateway operations. */
export class GatewayClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: GatewayClientOptions) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Scope path parameters shared by every operation. */
  private scopeParams(): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
      serviceName: this.serviceName,
    };
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const result = await this.execute<T>(method, pathTemplate, opts);
    return result.data;
  }

  /** `HEAD` transport returning the entity tag metadata of the resource. */
  async head(pathTemplate: string, opts: RequestOptions = {}): Promise<EntityTag> {
    const result = await this.execute<void>("HEAD", pathTemplate, opts);
    return { status: result.status, etag: result.etag };
  }

  private async execute<T>(method: string, pathTemplate: string, opts: RequestOptions): Promise<TransportResult<T>> {
    const url = buildUrl(
      this.baseUrl,
      pathTemplate,
      { ...this.scopeParams(), ...opts.pathParams },
      { "api-version": this.apiVersion, ...opts.query }
    );
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof GatewayApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<TransportResult<T>> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return {
          status: response.status,
          etag: response.headers.get("ETag") ?? response.headers.get("etag") ?? undefined,
          data: parsed as T,
        };
      }
      const error = new GatewayApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- Gateway ------------------------------------------------------------

  /** `GET .../gateways` - Lists a collection of gateways registered with the service. */
  listGateways(query: ListQuery = {}): Promise<GatewayCollection> {
    return this.request<GatewayCollection>("GET", GATEWAYS, { query });
  }

  /** `HEAD .../gateways/{gatewayId}` - Gets the entity state (Etag) version of a gateway. */
  getGatewayEntityTag(gatewayId: string): Promise<EntityTag> {
    return this.head(`${GATEWAYS}/{gatewayId}`, { pathParams: { gatewayId } });
  }

  /** `GET .../gateways/{gatewayId}` - Gets the details of the gateway. */
  getGateway(gatewayId: string): Promise<GatewayContract> {
    return this.request<GatewayContract>("GET", `${GATEWAYS}/{gatewayId}`, { pathParams: { gatewayId } });
  }

  /** `PUT .../gateways/{gatewayId}` - Creates or updates a gateway. */
  createOrUpdateGateway(
    gatewayId: string,
    body: GatewayContractBody,
    ifMatch?: string
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>("PUT", `${GATEWAYS}/{gatewayId}`, {
      pathParams: { gatewayId },
      body,
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
    });
  }

  /** `PATCH .../gateways/{gatewayId}` - Updates the details of the gateway. */
  updateGateway(gatewayId: string, body: GatewayContractBody, ifMatch: string): Promise<GatewayContract> {
    return this.request<GatewayContract>("PATCH", `${GATEWAYS}/{gatewayId}`, {
      pathParams: { gatewayId },
      body,
      headers: { "If-Match": ifMatch },
    });
  }

  /** `DELETE .../gateways/{gatewayId}` - Deletes a specific gateway. */
  deleteGateway(gatewayId: string, ifMatch: string): Promise<void> {
    return this.request<void>("DELETE", `${GATEWAYS}/{gatewayId}`, {
      pathParams: { gatewayId },
      headers: { "If-Match": ifMatch },
    });
  }

  /** `POST .../gateways/{gatewayId}/listKeys` - Retrieves gateway keys. */
  listGatewayKeys(gatewayId: string): Promise<GatewayKeysContract> {
    return this.request<GatewayKeysContract>("POST", `${GATEWAYS}/{gatewayId}/listKeys`, {
      pathParams: { gatewayId },
    });
  }

  /** `POST .../gateways/{gatewayId}/regenerateKey` - Regenerates a gateway key. */
  regenerateGatewayKey(gatewayId: string, body: GatewayKeyRegenerationRequestContract): Promise<void> {
    return this.request<void>("POST", `${GATEWAYS}/{gatewayId}/regenerateKey`, {
      pathParams: { gatewayId },
      body,
    });
  }

  /** `POST .../gateways/{gatewayId}/generateToken` - Gets a shared access token for the gateway. */
  generateGatewayToken(gatewayId: string, body: GatewayTokenRequestContract): Promise<GatewayTokenContract> {
    return this.request<GatewayTokenContract>("POST", `${GATEWAYS}/{gatewayId}/generateToken`, {
      pathParams: { gatewayId },
      body,
    });
  }

  // ---- GatewayHostnameConfiguration ---------------------------------------

  /** `GET .../gateways/{gatewayId}/hostnameConfigurations` - Lists hostname configurations. */
  listGatewayHostnameConfigurations(gatewayId: string, query: ListQuery = {}): Promise<GatewayHostnameConfigurationCollection> {
    return this.request<GatewayHostnameConfigurationCollection>("GET", `${GATEWAYS}/{gatewayId}/hostnameConfigurations`, {
      pathParams: { gatewayId },
      query,
    });
  }

  /** `HEAD .../hostnameConfigurations/{hcId}` - Checks that a hostname configuration exists. */
  getGatewayHostnameConfigurationEntityTag(gatewayId: string, hcId: string): Promise<EntityTag> {
    return this.head(`${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`, {
      pathParams: { gatewayId, hcId },
    });
  }

  /** `GET .../hostnameConfigurations/{hcId}` - Gets hostname configuration details. */
  getGatewayHostnameConfiguration(gatewayId: string, hcId: string): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>(
      "GET",
      `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
      { pathParams: { gatewayId, hcId } }
    );
  }

  /** `PUT .../hostnameConfigurations/{hcId}` - Creates or updates a hostname configuration. */
  createOrUpdateGatewayHostnameConfiguration(
    gatewayId: string,
    hcId: string,
    body: GatewayHostnameConfigurationContractBody,
    ifMatch?: string
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>(
      "PUT",
      `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
      {
        pathParams: { gatewayId, hcId },
        body,
        headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      }
    );
  }

  /** `DELETE .../hostnameConfigurations/{hcId}` - Deletes a hostname configuration. */
  deleteGatewayHostnameConfiguration(gatewayId: string, hcId: string, ifMatch: string): Promise<void> {
    return this.request<void>("DELETE", `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`, {
      pathParams: { gatewayId, hcId },
      headers: { "If-Match": ifMatch },
    });
  }

  // ---- GatewayApi ---------------------------------------------------------

  /** `GET .../gateways/{gatewayId}/apis` - Lists the APIs associated with a gateway. */
  listGatewayApis(gatewayId: string, query: ListQuery = {}): Promise<ApiCollection> {
    return this.request<ApiCollection>("GET", `${GATEWAYS}/{gatewayId}/apis`, {
      pathParams: { gatewayId },
      query,
    });
  }

  /** `HEAD .../apis/{apiId}` - Checks that an API is associated with the gateway. */
  getGatewayApiEntityTag(gatewayId: string, apiId: string): Promise<EntityTag> {
    return this.head(`${GATEWAYS}/{gatewayId}/apis/{apiId}`, { pathParams: { gatewayId, apiId } });
  }

  /** `PUT .../apis/{apiId}` - Adds an API to the gateway. */
  createOrUpdateGatewayApi(
    gatewayId: string,
    apiId: string,
    body?: AssociationContract
  ): Promise<ApiContract> {
    return this.request<ApiContract>("PUT", `${GATEWAYS}/{gatewayId}/apis/{apiId}`, {
      pathParams: { gatewayId, apiId },
      body,
    });
  }

  /** `DELETE .../apis/{apiId}` - Deletes an API from the gateway. */
  deleteGatewayApi(gatewayId: string, apiId: string): Promise<void> {
    return this.request<void>("DELETE", `${GATEWAYS}/{gatewayId}/apis/{apiId}`, {
      pathParams: { gatewayId, apiId },
    });
  }

  // ---- GatewayCertificateAuthority ---------------------------------------

  /** `GET .../gateways/{gatewayId}/certificateAuthorities` - Lists certificate authorities. */
  listGatewayCertificateAuthorities(
    gatewayId: string,
    query: ListQuery = {}
  ): Promise<GatewayCertificateAuthorityCollection> {
    return this.request<GatewayCertificateAuthorityCollection>(
      "GET",
      `${GATEWAYS}/{gatewayId}/certificateAuthorities`,
      { pathParams: { gatewayId }, query }
    );
  }

  /** `HEAD .../certificateAuthorities/{certificateId}` - Checks if a certificate is assigned. */
  getGatewayCertificateAuthorityEntityTag(gatewayId: string, certificateId: string): Promise<EntityTag> {
    return this.head(`${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`, {
      pathParams: { gatewayId, certificateId },
    });
  }

  /** `GET .../certificateAuthorities/{certificateId}` - Gets assigned certificate authority details. */
  getGatewayCertificateAuthority(
    gatewayId: string,
    certificateId: string
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>(
      "GET",
      `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
      { pathParams: { gatewayId, certificateId } }
    );
  }

  /** `PUT .../certificateAuthorities/{certificateId}` - Assigns a certificate as certificate authority. */
  createOrUpdateGatewayCertificateAuthority(
    gatewayId: string,
    certificateId: string,
    body: GatewayCertificateAuthorityContractBody,
    ifMatch?: string
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>(
      "PUT",
      `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
      {
        pathParams: { gatewayId, certificateId },
        body,
        headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      }
    );
  }

  /** `DELETE .../certificateAuthorities/{certificateId}` - Removes the certificate authority relationship. */
  deleteGatewayCertificateAuthority(gatewayId: string, certificateId: string, ifMatch: string): Promise<void> {
    return this.request<void>("DELETE", `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`, {
      pathParams: { gatewayId, certificateId },
      headers: { "If-Match": ifMatch },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: GATEWAYS, operationId: "Gateway_ListByService" },
  { method: "HEAD", path: `${GATEWAYS}/{gatewayId}`, operationId: "Gateway_GetEntityTag" },
  { method: "GET", path: `${GATEWAYS}/{gatewayId}`, operationId: "Gateway_Get" },
  { method: "PUT", path: `${GATEWAYS}/{gatewayId}`, operationId: "Gateway_CreateOrUpdate" },
  { method: "PATCH", path: `${GATEWAYS}/{gatewayId}`, operationId: "Gateway_Update" },
  { method: "DELETE", path: `${GATEWAYS}/{gatewayId}`, operationId: "Gateway_Delete" },
  { method: "POST", path: `${GATEWAYS}/{gatewayId}/listKeys`, operationId: "Gateway_ListKeys" },
  { method: "POST", path: `${GATEWAYS}/{gatewayId}/regenerateKey`, operationId: "Gateway_RegenerateKey" },
  { method: "POST", path: `${GATEWAYS}/{gatewayId}/generateToken`, operationId: "Gateway_GenerateToken" },
  {
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations`,
    operationId: "GatewayHostnameConfiguration_ListByService",
  },
  {
    method: "HEAD",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
    operationId: "GatewayHostnameConfiguration_GetEntityTag",
  },
  {
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
    operationId: "GatewayHostnameConfiguration_Get",
  },
  {
    method: "PUT",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
    operationId: "GatewayHostnameConfiguration_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${GATEWAYS}/{gatewayId}/hostnameConfigurations/{hcId}`,
    operationId: "GatewayHostnameConfiguration_Delete",
  },
  { method: "GET", path: `${GATEWAYS}/{gatewayId}/apis`, operationId: "GatewayApi_ListByService" },
  { method: "HEAD", path: `${GATEWAYS}/{gatewayId}/apis/{apiId}`, operationId: "GatewayApi_GetEntityTag" },
  { method: "PUT", path: `${GATEWAYS}/{gatewayId}/apis/{apiId}`, operationId: "GatewayApi_CreateOrUpdate" },
  { method: "DELETE", path: `${GATEWAYS}/{gatewayId}/apis/{apiId}`, operationId: "GatewayApi_Delete" },
  {
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities`,
    operationId: "GatewayCertificateAuthority_ListByService",
  },
  {
    method: "HEAD",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
    operationId: "GatewayCertificateAuthority_GetEntityTag",
  },
  {
    method: "GET",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
    operationId: "GatewayCertificateAuthority_Get",
  },
  {
    method: "PUT",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
    operationId: "GatewayCertificateAuthority_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${GATEWAYS}/{gatewayId}/certificateAuthorities/{certificateId}`,
    operationId: "GatewayCertificateAuthority_Delete",
  },
];
