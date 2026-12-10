/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Deployment Admin
 * Product Deployment client
 * (`apisguru-apis-azure.com-azsadmin-productdeployment-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default API version of the OpenAPI document. */
export const API_VERSION = "2019-01-01";

/** Default host of the OpenAPI document. */
export const BASE_URL = "https://management.azure.com";

/** Path prefix shared by every Product Deployment operation. */
export const PRODUCT_DEPLOYMENTS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments";

/** Path of a single Product Deployment resource. */
export const PRODUCT_DEPLOYMENT_PATH = `${PRODUCT_DEPLOYMENTS_PATH}/{productId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCT_DEPLOYMENTS_PATH, operationId: "ProductDeployments_List" },
  { method: "GET", path: PRODUCT_DEPLOYMENT_PATH, operationId: "ProductDeployments_Get" },
  { method: "POST", path: `${PRODUCT_DEPLOYMENT_PATH}/bootstrap`, operationId: "ProductDeployments_BootStrap" },
  { method: "POST", path: `${PRODUCT_DEPLOYMENT_PATH}/deploy`, operationId: "ProductDeployments_Deploy" },
  { method: "POST", path: `${PRODUCT_DEPLOYMENT_PATH}/lock`, operationId: "ProductDeployments_Lock" },
  { method: "POST", path: `${PRODUCT_DEPLOYMENT_PATH}/remove`, operationId: "ProductDeployments_Remove" },
  { method: "POST", path: `${PRODUCT_DEPLOYMENT_PATH}/rotateSecrets`, operationId: "ProductDeployments_RotateSecrets" },
  { method: "POST", path: `${PRODUCT_DEPLOYMENT_PATH}/unlock`, operationId: "ProductDeployments_Unlock" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic version object. */
export interface VersionInfo {
  /** The product version. */
  readonly version?: string;
}

/** Parameters for the bootstrap action. */
export interface BootStrapActionParameters {
  /** Generic version object. */
  readonly version?: string;
}

/** Parameters for the deploy action. */
export interface DeployActionParameters {
  /** Deployment parameters serialized as a JToken string. */
  readonly parameters?: string;
  /** Generic version object. */
  readonly version?: string;
}

/** Parameters for the unlock action. */
export interface UnlockActionParameters {
  /** Lock duration in TimeSpan format. */
  readonly duration?: string;
}

/** Status of a Product Deployment operation. */
export type DeploymentStatus =
  | "None"
  | "Bootstrapping"
  | "BootstrapSucceeded"
  | "BootstrapFailed"
  | "Deploying"
  | "DeploymentSucceeded"
  | "DeploymentFailed"
  | "Updating"
  | "UpdateSucceeded"
  | "UpdateFailed"
  | "Removing"
  | "RemoveFailed"
  | "SecretRotationInProgress"
  | "SecretRotationSucceeded"
  | "SecretRotationFailed"
  | "Migrated";

/** Resource provider deployment information. */
export interface DeploymentInfo {
  /** Identifier of the latest action plan instance resource. */
  readonly actionPlanInstanceResourceId?: string;
  /** Entity tag. */
  readonly eTag?: string;
  /** Latest deployment parameters as a JToken string. */
  readonly parameters?: string;
  /** The product version. */
  readonly version?: string;
}

/** External access information of a Product Deployment. */
export interface ExternalAccessInfo {
  /** The deployment start time. */
  readonly expirationTime?: string;
  /** Object identifier of the principal granted access. */
  readonly principalId?: string;
}

/** Resource type internal state. */
export interface ProductDeploymentsInternalState {
  /** Current external access role assignment identifier. */
  readonly externalAccessRoleAssignmentId?: string;
  /** Intermediate vault resource identifier. */
  readonly intermediateVaultId?: string;
  /** Intermediate vault URI. */
  readonly intermediateVaultUri?: string;
  /** Latest deployment job identifier. */
  readonly jobId?: string;
}

/** Secret rotation information. */
export interface SecretRotationInfo {
  /** Identifier of the latest secret rotation plan instance resource. */
  readonly secretRotationPlanInstanceResourceId?: string;
}

/** Error information attached to a Product Deployment. */
export interface ProductDeploymentError {
  /** Error code. */
  readonly code?: string;
  /** Nested error details. */
  readonly details?: unknown;
  /** Error message. */
  readonly message?: string;
}

/** Properties of a Product Deployment resource. */
export interface ProductDeploymentsProperties {
  /** Latest deployment information. */
  readonly deployment?: DeploymentInfo;
  /** Error information. */
  readonly error?: ProductDeploymentError;
  /** External access information. */
  readonly externalAccess?: ExternalAccessInfo;
  /** Resource type internal state. */
  readonly internalState?: ProductDeploymentsInternalState;
  /** Last successful deployment information. */
  readonly lastSuccessfulDeployment?: DeploymentInfo;
  /** The product identifier. */
  readonly productId?: string;
  /** The provisioning state. */
  readonly provisioningState?: string;
  /** Secret rotation information. */
  readonly secretRotation?: SecretRotationInfo;
  /** Deployment status. */
  readonly status?: DeploymentStatus;
  /** The product subscription identifier. */
  readonly subscriptionId?: string;
}

/** Product deployment entity. */
export interface ProductDeploymentResourceEntity {
  /** Entity tag. */
  readonly eTag?: string;
  /** Resource identifier. */
  readonly id?: string;
  /** Resource location. */
  readonly location?: string;
  /** Resource name. */
  readonly name?: string;
  /** Deployment properties. */
  readonly properties?: ProductDeploymentsProperties;
  /** Resource type. */
  readonly type?: string;
}

/** List of Product Deployments. */
export interface ProductDeploymentsList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of Product Deployments. */
  readonly value?: readonly ProductDeploymentResourceEntity[];
}

/** Constructor options for {@link ProductDeploymentClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
}

/** Common parameters of every Product Deployment operation. */
export interface SubscriptionParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Client API version, defaults to `2019-01-01`. */
  readonly apiVersion?: string;
}

/** Parameters addressing one Product Deployment resource. */
export interface ProductParams extends SubscriptionParams {
  /** The product identifier. */
  readonly productId: string;
}

/** Parameters of the bootstrap action. */
export interface BootStrapParams extends ProductParams {
  /** Bootstrap action payload. */
  readonly body: BootStrapActionParameters;
}

/** Parameters of the deploy action. */
export interface DeployParams extends ProductParams {
  /** Deploy action payload. */
  readonly body: DeployActionParameters;
}

/** Parameters of the unlock action. */
export interface UnlockParams extends ProductParams {
  /** Unlock action payload. */
  readonly body: UnlockActionParameters;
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
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Stack Admin Product Deployment API.
 *
 * @example
 * const client = new ProductDeploymentClient({ accessToken: token });
 * const deployments = await client.list({ subscriptionId });
 */
export class ProductDeploymentClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments`
   * (ProductDeployments_List) — lists the product deployments of a subscription.
   */
  async list(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProductDeploymentsList> {
    const response = await this.request<ProductDeploymentsList>("GET", PRODUCT_DEPLOYMENTS_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productDeployments/{productId}`
   * (ProductDeployments_Get) — gets one product deployment.
   */
  async get(
    params: ProductParams,
    options: RequestOptions = {}
  ): Promise<ProductDeploymentResourceEntity> {
    const response = await this.request<ProductDeploymentResourceEntity>(
      "GET",
      PRODUCT_DEPLOYMENT_PATH,
      {
        pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        options,
      }
    );
    return response.data;
  }

  /**
   * `POST .../{productId}/bootstrap` (ProductDeployments_BootStrap) — invokes the
   * bootstrap action on the product deployment.
   */
  async bootstrap(params: BootStrapParams, options: RequestOptions = {}): Promise<undefined> {
    const response = await this.request<undefined>("POST", `${PRODUCT_DEPLOYMENT_PATH}/bootstrap`, {
      pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
    return response.data;
  }

  /**
   * `POST .../{productId}/deploy` (ProductDeployments_Deploy) — invokes the deploy
   * action on the product.
   */
  async deploy(params: DeployParams, options: RequestOptions = {}): Promise<undefined> {
    const response = await this.request<undefined>("POST", `${PRODUCT_DEPLOYMENT_PATH}/deploy`, {
      pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
    return response.data;
  }

  /**
   * `POST .../{productId}/lock` (ProductDeployments_Lock) — locks the product
   * subscription.
   */
  async lock(params: ProductParams, options: RequestOptions = {}): Promise<undefined> {
    const response = await this.request<undefined>("POST", `${PRODUCT_DEPLOYMENT_PATH}/lock`, {
      pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /**
   * `POST .../{productId}/remove` (ProductDeployments_Remove) — invokes the remove
   * action on the product deployment.
   */
  async remove(params: ProductParams, options: RequestOptions = {}): Promise<undefined> {
    const response = await this.request<undefined>("POST", `${PRODUCT_DEPLOYMENT_PATH}/remove`, {
      pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /**
   * `POST .../{productId}/rotateSecrets` (ProductDeployments_RotateSecrets) —
   * invokes the rotate secrets action on the product deployment.
   */
  async rotateSecrets(params: ProductParams, options: RequestOptions = {}): Promise<undefined> {
    const response = await this.request<undefined>(
      "POST",
      `${PRODUCT_DEPLOYMENT_PATH}/rotateSecrets`,
      {
        pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        options,
      }
    );
    return response.data;
  }

  /**
   * `POST .../{productId}/unlock` (ProductDeployments_Unlock) — unlocks the product
   * subscription.
   */
  async unlock(params: UnlockParams, options: RequestOptions = {}): Promise<undefined> {
    const response = await this.request<undefined>("POST", `${PRODUCT_DEPLOYMENT_PATH}/unlock`, {
      pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
    return response.data;
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec
  ): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders(spec.headers);
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new ProductDeploymentClient(options)`. */
export function createClient(options: ClientOptions = {}): ProductDeploymentClient {
  return new ProductDeploymentClient(options);
}
