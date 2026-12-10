/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Deployment Admin
 * Product Secret client
 * (`apisguru-apis-azure.com-azsadmin-productsecret-2019-01-01-swagger`).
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

/** Default server of the OpenAPI document. */
export const BASE_URL = "https://management.azure.com";

const PREFIX = "/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global";

/** Path template of `ProductSecrets_List` (product package secrets). */
export const PRODUCT_PACKAGES_SECRETS_PATH = `${PREFIX}/productPackages/{productId}/secrets`;

/** Path template of `ProductSecrets_Get`. */
export const PRODUCT_SECRET_PATH = `${PREFIX}/productSecrets/{productId}/secrets/{secretName}`;

/** Path template of `ProductSecrets_Import`. */
export const PRODUCT_SECRET_IMPORT_PATH = `${PRODUCT_SECRET_PATH}/import`;

/** Path template of `ProductSecrets_Validate`. */
export const PRODUCT_SECRET_VALIDATE_PATH = `${PRODUCT_SECRET_PATH}/validate`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCT_PACKAGES_SECRETS_PATH, operationId: "ProductSecrets_List" },
  { method: "GET", path: PRODUCT_SECRET_PATH, operationId: "ProductSecrets_Get" },
  { method: "POST", path: PRODUCT_SECRET_IMPORT_PATH, operationId: "ProductSecrets_Import" },
  { method: "POST", path: PRODUCT_SECRET_VALIDATE_PATH, operationId: "ProductSecrets_Validate" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Object model of the Azure resource manager base resource. */
export interface Resource {
  /** ID of the resource. */
  readonly id?: string;
  /** Location of the resource. */
  readonly location?: string;
  /** Name of the resource. */
  readonly name?: string;
  /** Type of the resource. */
  readonly type?: string;
}

/** Specifies the secret kind. */
export type SecretKind = "AdHoc" | "Certificate" | "Password" | "StorageAccount" | "SymmetricKey";

/** Specifies the secret status. */
export type SecretStatus = "NotUploaded" | "Uploaded" | "Deployed";

/** Specifies the secret rotation status. */
export type SecretRotationStatus = "None" | "InProgress" | "Complete";

/** The storage account key rotation status of a secret descriptor. */
export type RotationStatus = "None" | "PlantNewSak" | "RotateInactiveSak" | "Complete";

/** The secret type-specific descriptor. */
export interface SecretDescriptor {
  /** The allowed characters in the password. */
  readonly allowedCharacters?: string;
  /** Alternative DNS names. */
  readonly alternativeDnsNames?: readonly string[];
  /** The list of alternative IP addresses. */
  readonly alternativeIpAddresses?: readonly string[];
  /** The key length. */
  readonly keyLength?: number;
  /** The minimum password length is 8 characters, the maximum is 128. */
  readonly passwordLength?: number;
  /** Password validation regular expression. */
  readonly passwordValidationRegex?: string;
  /** The storage account key secret rotation status. */
  readonly rotationStatus?: RotationStatus;
  /** Whether the secondary or primary storage account key is active as a secret. */
  readonly secondaryKeyIsActive?: boolean;
  /** Certificate's subject. */
  readonly subject?: string;
}

/** Represents the secret state. */
export interface SecretState {
  /** The secret expiration date. */
  readonly expirationDate?: string;
  /** The secret rotation status. */
  readonly rotationStatus?: SecretRotationStatus;
  /** The secret status. */
  readonly status?: SecretStatus;
}

/** Properties of a product secret. */
export interface ProductSecretProperties {
  /** The secret description. */
  readonly description?: string;
  /** The expiration period of the secret (ISO8601). */
  readonly expiresAfter?: string;
  /** Provisioning state of the resource. */
  readonly provisioningState?: string;
  /** The secret type-specific descriptor. */
  readonly secretDescriptor?: SecretDescriptor;
  /** Specifies the secret kind. */
  readonly secretKind?: SecretKind;
  /** The secret state. */
  readonly secretState?: SecretState;
}

/** Properties for a product secret. */
export interface ProductSecret extends Resource {
  /** Properties of the product secret. */
  readonly properties?: ProductSecretProperties;
}

/** List of product secrets. */
export interface ProductSecretsList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of product secrets. */
  readonly value?: readonly ProductSecret[];
}

/** Parameters required for creating/updating a product secret. */
export interface SecretParameters {
  /** The password as a secure string. */
  readonly password?: string;
  /** The pfx certificate file location. */
  readonly pfxFileName?: string;
  /** The pfx certificate file password as a secure string. */
  readonly pfxPassword?: string;
  /** The secret value in a secure string format. */
  readonly secretValue?: string;
  /** The symmetric key as a secure string. */
  readonly symmetricKey?: string;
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

/** Constructor options for {@link ProductSecretClient}. */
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

/** Parameters shared by every product secret operation. */
export interface SecretPathParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** The product identifier. */
  readonly productId: string;
  /** Client API version, defaults to `2019-01-01`. */
  readonly apiVersion?: string;
}

/** Parameters of `ProductSecrets_Get` (and of the import/validate actions). */
export interface SecretNamePathParams extends SecretPathParams {
  /** The secret name. */
  readonly secretName: string;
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

function queryOf(params: SecretPathParams, fallback: string): Record<string, QueryValue> {
  return { "api-version": params.apiVersion ?? fallback };
}

/**
 * Typed client for the Azure Stack Admin Product Secret API.
 *
 * @example
 * const client = new ProductSecretClient({ accessToken: token });
 * const secrets = await client.productSecretsList({ subscriptionId: sub, productId: "pkg" });
 */
export class ProductSecretClient {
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productPackages/{productId}/secrets`
   * (ProductSecrets_List) — returns an array of product secrets.
   */
  async productSecretsList(
    params: SecretPathParams,
    options: RequestOptions = {}
  ): Promise<ProductSecretsList> {
    const response = await this.request<ProductSecretsList>("GET", PRODUCT_PACKAGES_SECRETS_PATH, {
      pathParams: { subscriptionId: params.subscriptionId, productId: params.productId },
      query: queryOf(params, this.apiVersion),
      options,
    });
    return response.data;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/productSecrets/{productId}/secrets/{secretName}`
   * (ProductSecrets_Get) — retrieves the specific product secret details.
   */
  async productSecretsGet(
    params: SecretNamePathParams,
    options: RequestOptions = {}
  ): Promise<ProductSecret> {
    const response = await this.request<ProductSecret>("GET", PRODUCT_SECRET_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        productId: params.productId,
        secretName: params.secretName,
      },
      query: queryOf(params, this.apiVersion),
      options,
    });
    return response.data;
  }

  /**
   * `POST .../productSecrets/{productId}/secrets/{secretName}/import`
   * (ProductSecrets_Import) — imports a product secret.
   */
  async productSecretsImport(
    params: SecretNamePathParams,
    body: SecretParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("POST", PRODUCT_SECRET_IMPORT_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        productId: params.productId,
        secretName: params.secretName,
      },
      query: queryOf(params, this.apiVersion),
      body,
      options,
    });
  }

  /**
   * `POST .../productSecrets/{productId}/secrets/{secretName}/validate`
   * (ProductSecrets_Validate) — validates a product secret.
   */
  async productSecretsValidate(
    params: SecretNamePathParams,
    body: SecretParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("POST", PRODUCT_SECRET_VALIDATE_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        productId: params.productId,
        secretName: params.secretName,
      },
      query: queryOf(params, this.apiVersion),
      body,
      options,
    });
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

/** Convenience factory mirroring `new ProductSecretClient(options)`. */
export function createClient(options: ClientOptions = {}): ProductSecretClient {
  return new ProductSecretClient(options);
}
