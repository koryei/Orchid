/**
 * Zero-dependency TypeScript SDK for the Azure App Service Web Resource Provider API
 * (`apisguru-apis-azure.com-web-resourceprovider-2019-08-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Web/publishingUsers/web", operationId: "GetPublishingUser" },
  { method: "PUT", path: "/providers/Microsoft.Web/publishingUsers/web", operationId: "UpdatePublishingUser" },
  { method: "GET", path: "/providers/Microsoft.Web/sourcecontrols", operationId: "ListSourceControls" },
  { method: "GET", path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}", operationId: "GetSourceControl" },
  { method: "PUT", path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}", operationId: "UpdateSourceControl" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/billingMeters",
    operationId: "ListBillingMeters",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability",
    operationId: "CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/deploymentLocations",
    operationId: "GetSubscriptionDeploymentLocations",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions",
    operationId: "ListGeoRegions",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/listSitesAssignedToHostName",
    operationId: "ListSiteIdentifiersAssignedToHostName",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers",
    operationId: "ListPremierAddOnOffers",
  },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/skus", operationId: "ListSkus" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/verifyHostingEnvironmentVnet",
    operationId: "VerifyHostingEnvironmentVnet",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
    operationId: "Move",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate",
    operationId: "Validate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/validateMoveResources",
    operationId: "ValidateMove",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Base shape of an Azure proxy-only resource. */
export interface ProxyOnlyResource {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of the publishing user credentials. */
export interface PublishingUserProperties {
  readonly publishingPassword?: string;
  readonly publishingPasswordHash?: string;
  readonly publishingPasswordHashSalt?: string;
  readonly publishingUserName: string;
  readonly scmUri?: string;
}

/** User credentials used for publishing activity. */
export interface PublishingUser extends ProxyOnlyResource {
  readonly properties?: PublishingUserProperties;
}

/** Properties of a source control OAuth token. */
export interface SourceControlProperties {
  readonly expirationTime?: string;
  readonly refreshToken?: string;
  readonly token?: string;
  readonly tokenSecret?: string;
}

/** The source control OAuth token. */
export interface SourceControl extends ProxyOnlyResource {
  readonly properties?: SourceControlProperties;
}

/** Collection of source controls. */
export interface SourceControlCollection {
  readonly nextLink?: string;
  readonly value: readonly SourceControl[];
}

/** App Service billing entity describing a meter. */
export interface BillingMeter extends ProxyOnlyResource {
  readonly properties?: {
    readonly billingLocation?: string;
    readonly friendlyName?: string;
    readonly meterId?: string;
    readonly osType?: string;
    readonly resourceType?: string;
    readonly shortName?: string;
  };
}

/** Collection of billing meters. */
export interface BillingMeterCollection {
  readonly nextLink?: string;
  readonly value: readonly BillingMeter[];
}

/** Resource name availability request content. */
export interface ResourceNameAvailabilityRequest {
  readonly isFqdn?: boolean;
  readonly name: string;
  readonly type: string;
}

/** Information regarding availability of a resource name. */
export interface ResourceNameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Geographical region. */
export interface GeoRegion extends ProxyOnlyResource {
  readonly properties?: {
    readonly description?: string;
    readonly displayName?: string;
    readonly orgDomain?: string;
  };
}

/** Collection of geographical regions. */
export interface GeoRegionCollection {
  readonly nextLink?: string;
  readonly value: readonly GeoRegion[];
}

/** Information needed to create resources on an App Service Environment. */
export interface HostingEnvironmentDeploymentInfo {
  readonly location?: string;
  readonly name?: string;
}

/** List of available locations for deployment of App Service resources. */
export interface DeploymentLocations {
  readonly hostingEnvironmentDeploymentInfos?: readonly HostingEnvironmentDeploymentInfo[];
  readonly hostingEnvironments?: readonly {
    readonly name: string;
    readonly location: string;
    readonly [key: string]: unknown;
  }[];
  readonly locations?: readonly GeoRegion[];
}

/** Identifier of a resource assigned to a hostname. */
export interface HostNameBindingIdentifier extends ProxyOnlyResource {
  readonly properties?: {
    readonly id?: string;
  };
}

/** Collection of identifiers. */
export interface IdentifierCollection {
  readonly nextLink?: string;
  readonly value: readonly HostNameBindingIdentifier[];
}

/** Premier add-on offer. */
export interface PremierAddOnOffer extends ProxyOnlyResource {
  readonly properties?: {
    readonly legalTermsUrl?: string;
    readonly marketplaceOffer?: string;
    readonly marketplacePublisher?: string;
    readonly privacyPolicyUrl?: string;
    readonly product?: string;
    readonly promoCodeRequired?: boolean;
    readonly quota?: number;
    readonly sku?: string;
    readonly vendor?: string;
    readonly webHostingPlanRestrictions?: string;
  };
}

/** Collection of premier add-on offers. */
export interface PremierAddOnOfferCollection {
  readonly nextLink?: string;
  readonly value: readonly PremierAddOnOffer[];
}

/** A Global SKU Description. */
export interface GlobalCsmSkuDescription {
  readonly capabilities?: readonly {
    readonly name?: string;
    readonly reason?: string;
    readonly value?: string;
  }[];
  readonly capacity?: {
    readonly default?: number;
    readonly maximum?: number;
    readonly minimum?: number;
    readonly scaleType?: string;
  };
  readonly family?: string;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Collection of SKU information. */
export interface SkuInfos {
  readonly resourceType?: string;
  readonly skus?: readonly GlobalCsmSkuDescription[];
}

/** The required set of inputs to validate a VNET. */
export interface VnetParameters extends ProxyOnlyResource {
  readonly properties?: {
    readonly vnetName?: string;
    readonly vnetResourceGroup?: string;
    readonly vnetSubnetName?: string;
  };
}

/** A class that describes a test that failed during NSG and UDR validation. */
export interface VnetValidationTestFailure extends ProxyOnlyResource {
  readonly properties?: {
    readonly details?: string;
    readonly testName?: string;
  };
}

/** A class that describes the reason for a validation failure. */
export interface VnetValidationFailureDetails extends ProxyOnlyResource {
  readonly properties?: {
    readonly failed?: boolean;
    readonly failedTests?: readonly VnetValidationTestFailure[];
  };
}

/** Object with a list of the resources that need to be moved and the resource group they should be moved to. */
export interface CsmMoveResourceEnvelope {
  readonly resources?: readonly string[];
  readonly targetResourceGroup?: string;
}

/** App properties used for validation. */
export interface ValidateProperties {
  readonly capacity?: number;
  readonly containerImagePlatform?: string;
  readonly containerImageRepository?: string;
  readonly containerImageTag?: string;
  readonly containerRegistryBaseUrl?: string;
  readonly containerRegistryPassword?: string;
  readonly containerRegistryUsername?: string;
  readonly hostingEnvironment?: string;
  readonly isSpot?: boolean;
  readonly isXenon?: boolean;
  readonly needLinuxWorkers?: boolean;
  readonly serverFarmId?: string;
  readonly skuName?: string;
}

/** Resource validation request content. */
export interface ValidateRequest {
  readonly location: string;
  readonly name: string;
  readonly properties: ValidateProperties;
  readonly type: string;
}

/** Error details for when validation fails. */
export interface ValidateResponseError {
  readonly code?: string;
  readonly message?: string;
}

/** Describes the result of resource validation. */
export interface ValidateResponse {
  readonly error?: ValidateResponseError;
  readonly status?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Source control type scoped parameters. */
export interface SourceControlParams {
  sourceControlType: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const PUBLISHING_USER_PATH = "/providers/Microsoft.Web/publishingUsers/web";
const SOURCE_CONTROLS_PATH = "/providers/Microsoft.Web/sourcecontrols";
const SOURCE_CONTROL_PATH = "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}";
const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Web";
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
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

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure App Service Web Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const regions = await client.listGeoRegions(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Web/publishingUsers/web` — gets the publishing user. */
  async getPublishingUser(options: RequestOptions = {}): Promise<PublishingUser> {
    return this.request<PublishingUser>("GET", PUBLISHING_USER_PATH, {}, {}, options);
  }

  /** `PUT /providers/Microsoft.Web/publishingUsers/web` — updates the publishing user. */
  async updatePublishingUser(body: PublishingUser, options: RequestOptions = {}): Promise<PublishingUser> {
    return this.request<PublishingUser>("PUT", PUBLISHING_USER_PATH, {}, {}, options, body);
  }

  /** `GET /providers/Microsoft.Web/sourcecontrols` — lists the source controls available for Azure websites. */
  async listSourceControls(options: RequestOptions = {}): Promise<SourceControlCollection> {
    return this.request<SourceControlCollection>("GET", SOURCE_CONTROLS_PATH, {}, {}, options);
  }

  /** `GET /providers/Microsoft.Web/sourcecontrols/{sourceControlType}` — gets a source control token. */
  async getSourceControl(params: SourceControlParams, options: RequestOptions = {}): Promise<SourceControl> {
    return this.request<SourceControl>(
      "GET",
      SOURCE_CONTROL_PATH,
      { sourceControlType: params.sourceControlType },
      {},
      options
    );
  }

  /** `PUT /providers/Microsoft.Web/sourcecontrols/{sourceControlType}` — updates a source control token. */
  async updateSourceControl(
    params: SourceControlParams,
    body: SourceControl,
    options: RequestOptions = {}
  ): Promise<SourceControl> {
    return this.request<SourceControl>(
      "PUT",
      SOURCE_CONTROL_PATH,
      { sourceControlType: params.sourceControlType },
      {},
      options,
      body
    );
  }

  /** `GET .../billingMeters` — gets a list of meters for a given location. */
  async listBillingMeters(
    params: SubscriptionParams & { billingLocation?: string; osType?: string },
    options: RequestOptions = {}
  ): Promise<BillingMeterCollection> {
    return this.request<BillingMeterCollection>(
      "GET",
      `${SUB_BASE}/billingMeters`,
      { subscriptionId: params.subscriptionId },
      { billingLocation: params.billingLocation, osType: params.osType },
      options
    );
  }

  /** `POST .../checknameavailability` — checks if a resource name is available. */
  async checkNameAvailability(
    subscriptionId: string,
    body: ResourceNameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>(
      "POST",
      `${SUB_BASE}/checknameavailability`,
      { subscriptionId },
      {},
      options,
      body
    );
  }

  /** `GET .../deploymentLocations` — gets available geo regions plus ministamps. */
  async getSubscriptionDeploymentLocations(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<DeploymentLocations> {
    return this.request<DeploymentLocations>(
      "GET",
      `${SUB_BASE}/deploymentLocations`,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET .../geoRegions` — gets a list of available geographical regions. */
  async listGeoRegions(
    params: SubscriptionParams & {
      sku?: string;
      linuxWorkersEnabled?: boolean;
      xenonWorkersEnabled?: boolean;
      linuxDynamicWorkersEnabled?: boolean;
    },
    options: RequestOptions = {}
  ): Promise<GeoRegionCollection> {
    return this.request<GeoRegionCollection>(
      "GET",
      `${SUB_BASE}/geoRegions`,
      { subscriptionId: params.subscriptionId },
      {
        sku: params.sku,
        linuxWorkersEnabled: params.linuxWorkersEnabled,
        xenonWorkersEnabled: params.xenonWorkersEnabled,
        linuxDynamicWorkersEnabled: params.linuxDynamicWorkersEnabled,
      },
      options
    );
  }

  /** `POST .../listSitesAssignedToHostName` — lists all apps assigned to a hostname. */
  async listSiteIdentifiersAssignedToHostName(
    subscriptionId: string,
    body: { name?: string },
    options: RequestOptions = {}
  ): Promise<IdentifierCollection> {
    return this.request<IdentifierCollection>(
      "POST",
      `${SUB_BASE}/listSitesAssignedToHostName`,
      { subscriptionId },
      {},
      options,
      body
    );
  }

  /** `GET .../premieraddonoffers` — lists all premier add-on offers. */
  async listPremierAddOnOffers(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<PremierAddOnOfferCollection> {
    return this.request<PremierAddOnOfferCollection>(
      "GET",
      `${SUB_BASE}/premieraddonoffers`,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET .../skus` — lists all SKUs. */
  async listSkus(subscriptionId: string, options: RequestOptions = {}): Promise<SkuInfos> {
    return this.request<SkuInfos>("GET", `${SUB_BASE}/skus`, { subscriptionId }, {}, options);
  }

  /** `POST .../verifyHostingEnvironmentVnet` — verifies VNET compatibility with an App Service Environment. */
  async verifyHostingEnvironmentVnet(
    subscriptionId: string,
    body: VnetParameters,
    options: RequestOptions = {}
  ): Promise<VnetValidationFailureDetails> {
    return this.request<VnetValidationFailureDetails>(
      "POST",
      `${SUB_BASE}/verifyHostingEnvironmentVnet`,
      { subscriptionId },
      {},
      options,
      body
    );
  }

  /** `POST .../resourceGroups/{resourceGroupName}/moveResources` — moves resources between resource groups. */
  async move(
    params: ResourceGroupParams,
    body: CsmMoveResourceEnvelope,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${RG_BASE}/moveResources`,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options,
      body
    );
  }

  /** `POST .../providers/Microsoft.Web/validate` — validates if a resource can be created. */
  async validate(
    params: ResourceGroupParams,
    body: ValidateRequest,
    options: RequestOptions = {}
  ): Promise<ValidateResponse> {
    return this.request<ValidateResponse>(
      "POST",
      `${RG_BASE}/providers/Microsoft.Web/validate`,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options,
      body
    );
  }

  /** `POST .../validateMoveResources` — validates whether a resource can be moved. */
  async validateMove(
    params: ResourceGroupParams,
    body: CsmMoveResourceEnvelope,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${RG_BASE}/validateMoveResources`,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options,
      body
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
