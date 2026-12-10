/**
 * Zero-dependency TypeScript SDK for the Azure Web Resource Provider
 * (`apisguru-apis-azure.com-web-resourceprovider-2018-02-01-swagger`).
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
  {
    method: "GET",
    path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}",
    operationId: "GetSourceControl",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}",
    operationId: "UpdateSourceControl",
  },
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/skus",
    operationId: "ListSkus",
  },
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validateContainerSettings",
    operationId: "ValidateContainerSettings",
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

/** Azure ARM proxy envelope shared by most Web RP resources. */
export interface ArmResource {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
}

/** User credentials used for publishing activity. */
export interface PublishingUser extends ArmResource {
  readonly properties?: {
    readonly publishingPassword?: string;
    readonly publishingPasswordHash?: string;
    readonly publishingPasswordHashSalt?: string;
    readonly publishingUserName: string;
    readonly scmUri?: string;
  };
}

/** The source control OAuth token. */
export interface SourceControl extends ArmResource {
  readonly properties?: {
    readonly expirationTime?: string;
    readonly refreshToken?: string;
    readonly token?: string;
    readonly tokenSecret?: string;
  };
}

/** Collection of source controls. */
export interface SourceControlCollection {
  readonly nextLink?: string;
  readonly value: readonly SourceControl[];
}

/** App Service billing entity describing one billable meter. */
export interface BillingMeter extends ArmResource {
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
export interface GeoRegion extends ArmResource {
  readonly properties?: {
    readonly description?: string;
    readonly displayName?: string;
  };
}

/** Collection of geographical regions. */
export interface GeoRegionCollection {
  readonly nextLink?: string;
  readonly value: readonly GeoRegion[];
}

/** List of available deployment locations. */
export interface DeploymentLocations {
  readonly hostingEnvironmentDeploymentInfos?: readonly {
    readonly location?: string;
    readonly name?: string;
  }[];
  readonly hostingEnvironments?: readonly Record<string, unknown>[];
  readonly locations?: readonly GeoRegion[];
}

/** Identifies an object by name. */
export interface Identifier {
  readonly name?: string;
}

/** A domain specific resource identifier. */
export interface IdentifierResource extends ArmResource {
  readonly properties?: {
    readonly id?: string;
  };
}

/** Collection of identifiers. */
export interface IdentifierCollection {
  readonly nextLink?: string;
  readonly value: readonly IdentifierResource[];
}

/** Premier add-on offer. */
export interface PremierAddOnOffer extends ArmResource {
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
  readonly capabilities?: readonly { name?: string; reason?: string; value?: string }[];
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
export interface VnetParameters extends ArmResource {
  readonly properties?: {
    readonly vnetName?: string;
    readonly vnetResourceGroup?: string;
    readonly vnetSubnetName?: string;
  };
}

/** A class that describes a test that failed during NSG and UDR validation. */
export interface VnetValidationTestFailure extends ArmResource {
  readonly properties?: {
    readonly details?: string;
    readonly testName?: string;
  };
}

/** A class that describes the reason for a validation failure. */
export interface VnetValidationFailureDetails extends ArmResource {
  readonly properties?: {
    readonly failed?: boolean;
    readonly failedTests?: readonly VnetValidationTestFailure[];
  };
}

/** Object with a list of the resources that need to be moved and their target group. */
export interface CsmMoveResourceEnvelope {
  readonly resources?: readonly string[];
  readonly targetResourceGroup?: string;
}

/** App properties used for validation. */
export interface ValidateProperties {
  readonly capacity?: number;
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

/** Container settings validation request context. */
export interface ValidateContainerSettingsRequest {
  readonly baseUrl?: string;
  readonly password?: string;
  readonly platform?: string;
  readonly repository?: string;
  readonly tag?: string;
  readonly username?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options for `publishingUsers/web` operations. */
export interface PublishingUserParams {
  apiVersion?: string;
}

/** Options for `sourcecontrols` operations. */
export interface SourceControlParams {
  sourceControlType: string;
  apiVersion?: string;
}

/** Options for `billingMeters`. */
export interface BillingMetersParams extends SubscriptionParams {
  billingLocation?: string;
  osType?: string;
}

/** Options for `geoRegions`. */
export interface GeoRegionsParams extends SubscriptionParams {
  sku?: string;
  linuxWorkersEnabled?: boolean;
  xenonWorkersEnabled?: boolean;
  linuxDynamicWorkersEnabled?: boolean;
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
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Web Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const regions = await client.listGeoRegions({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** `GET /providers/Microsoft.Web/publishingUsers/web` — gets publishing user. */
  async getPublishingUser(
    params: PublishingUserParams = {},
    options: RequestOptions = {}
  ): Promise<PublishingUser> {
    return this.request<PublishingUser>(
      "GET",
      "/providers/Microsoft.Web/publishingUsers/web",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /providers/Microsoft.Web/publishingUsers/web` — updates publishing user. */
  async updatePublishingUser(
    body: PublishingUser,
    params: PublishingUserParams = {},
    options: RequestOptions = {}
  ): Promise<PublishingUser> {
    return this.request<PublishingUser>(
      "PUT",
      "/providers/Microsoft.Web/publishingUsers/web",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Web/sourcecontrols` — gets the available source controls. */
  async listSourceControls(
    params: PublishingUserParams = {},
    options: RequestOptions = {}
  ): Promise<SourceControlCollection> {
    return this.request<SourceControlCollection>(
      "GET",
      "/providers/Microsoft.Web/sourcecontrols",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Web/sourcecontrols/{sourceControlType}` — gets a source control token. */
  async getSourceControl(
    params: SourceControlParams,
    options: RequestOptions = {}
  ): Promise<SourceControl> {
    return this.request<SourceControl>(
      "GET",
      this.sourceControlPath(params.sourceControlType),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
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
      this.sourceControlPath(params.sourceControlType),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../providers/Microsoft.Web/billingMeters` — lists meters for a location. */
  async listBillingMeters(
    params: BillingMetersParams,
    options: RequestOptions = {}
  ): Promise<BillingMeterCollection> {
    return this.request<BillingMeterCollection>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Web/billingMeters`,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        billingLocation: params.billingLocation,
        osType: params.osType,
      },
      undefined,
      options
    );
  }

  /** `POST .../providers/Microsoft.Web/checknameavailability` — checks a resource name. */
  async checkNameAvailability(
    params: SubscriptionParams,
    body: ResourceNameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>(
      "POST",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Web/checknameavailability`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../providers/Microsoft.Web/deploymentLocations` — lists deployment locations. */
  async getSubscriptionDeploymentLocations(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<DeploymentLocations> {
    return this.request<DeploymentLocations>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Web/deploymentLocations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../providers/Microsoft.Web/geoRegions` — lists available geographical regions. */
  async listGeoRegions(
    params: GeoRegionsParams,
    options: RequestOptions = {}
  ): Promise<GeoRegionCollection> {
    return this.request<GeoRegionCollection>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Web/geoRegions`,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        sku: params.sku,
        linuxWorkersEnabled: params.linuxWorkersEnabled,
        xenonWorkersEnabled: params.xenonWorkersEnabled,
        linuxDynamicWorkersEnabled: params.linuxDynamicWorkersEnabled,
      },
      undefined,
      options
    );
  }

  /** `POST .../providers/Microsoft.Web/listSitesAssignedToHostName` — lists apps for a hostname. */
  async listSiteIdentifiersAssignedToHostName(
    params: SubscriptionParams,
    body: Identifier,
    options: RequestOptions = {}
  ): Promise<IdentifierCollection> {
    return this.request<IdentifierCollection>(
      "POST",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Web/listSitesAssignedToHostName`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../providers/Microsoft.Web/premieraddonoffers` — lists premier add-on offers. */
  async listPremierAddOnOffers(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PremierAddOnOfferCollection> {
    return this.request<PremierAddOnOfferCollection>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Web/premieraddonoffers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../providers/Microsoft.Web/skus` — lists all SKUs. */
  async listSkus(params: SubscriptionParams, options: RequestOptions = {}): Promise<SkuInfos> {
    return this.request<SkuInfos>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Web/skus`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../providers/Microsoft.Web/verifyHostingEnvironmentVnet` — verifies VNET compatibility. */
  async verifyHostingEnvironmentVnet(
    params: SubscriptionParams,
    body: VnetParameters,
    options: RequestOptions = {}
  ): Promise<VnetValidationFailureDetails> {
    return this.request<VnetValidationFailureDetails>(
      "POST",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Web/verifyHostingEnvironmentVnet`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../resourceGroups/{resourceGroupName}/moveResources` — moves resources between groups. */
  async move(
    params: ResourceGroupParams,
    body: CsmMoveResourceEnvelope,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.resourceGroupPath(params)}/moveResources`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate` — validates a resource. */
  async validate(
    params: ResourceGroupParams,
    body: ValidateRequest,
    options: RequestOptions = {}
  ): Promise<ValidateResponse> {
    return this.request<ValidateResponse>(
      "POST",
      `${this.resourceGroupPath(params)}/providers/Microsoft.Web/validate`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../providers/Microsoft.Web/validateContainerSettings` — validates container settings. */
  async validateContainerSettings(
    params: ResourceGroupParams,
    body: ValidateContainerSettingsRequest,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "POST",
      `${this.resourceGroupPath(params)}/providers/Microsoft.Web/validateContainerSettings`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../resourceGroups/{resourceGroupName}/validateMoveResources` — validates a resource move. */
  async validateMove(
    params: ResourceGroupParams,
    body: CsmMoveResourceEnvelope,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.resourceGroupPath(params)}/validateMoveResources`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private resourceGroupPath(params: ResourceGroupParams): string {
    return `${this.subscriptionPath(params.subscriptionId)}/resourceGroups/${encodeSegment(
      params.resourceGroupName,
      "resourceGroupName"
    )}`;
  }

  private sourceControlPath(sourceControlType: string): string {
    return `/providers/Microsoft.Web/sourcecontrols/${encodeSegment(sourceControlType, "sourceControlType")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
