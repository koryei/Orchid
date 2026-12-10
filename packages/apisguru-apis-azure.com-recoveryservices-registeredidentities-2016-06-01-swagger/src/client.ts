/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services
 * Registered Identities / Vault Certificates Resource Provider
 * (`apisguru-apis-azure.com-recoveryservices-registeredidentities-2016-06-01-swagger`).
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
  {
    method: "PUT",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/certificates/{certificateName}",
    operationId: "VaultCertificates_Create",
  },
  {
    method: "DELETE",
    path: "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/registeredIdentities/{identityName}",
    operationId: "RegisteredIdentities_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Authentication type of a raw certificate. */
export type RawCertificateAuthType =
  | "Invalid"
  | "ACS"
  | "AAD"
  | "AccessControlService"
  | "AzureActiveDirectory";

/** Raw certificate data. */
export interface RawCertificateData {
  readonly authType?: RawCertificateAuthType;
  readonly certificate?: string;
}

/** Details of the certificate to be uploaded to the vault. */
export interface CertificateRequest {
  readonly properties?: RawCertificateData;
}

/** Certificate details representing the vault credentials. */
export interface ResourceCertificateDetails {
  readonly authType: string;
  readonly certificate?: string;
  readonly friendlyName?: string;
  readonly issuer?: string;
  readonly resourceId?: number;
  readonly subject?: string;
  readonly thumbprint?: string;
  readonly validFrom?: string;
  readonly validTo?: string;
}

/** Certificate details representing the vault credentials for AAD. */
export interface ResourceCertificateAndAadDetails extends ResourceCertificateDetails {
  readonly aadAuthority: string;
  readonly aadTenantId: string;
  readonly azureManagementEndpointAudience: string;
  readonly servicePrincipalClientId: string;
  readonly servicePrincipalObjectId: string;
}

/** Certificate details representing the vault credentials for ACS. */
export interface ResourceCertificateAndAcsDetails extends ResourceCertificateDetails {
  readonly globalAcsHostName: string;
  readonly globalAcsNamespace: string;
  readonly globalAcsRPRealm: string;
}

/** Certificate corresponding to a vault that clients register themselves with. */
export interface VaultCertificateResponse {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ResourceCertificateDetails;
  readonly type?: string;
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

/** Path parameters shared by every operation of this API. */
export interface VaultScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  vaultName: string;
  apiVersion?: string;
}

/** Options accepted by `VaultCertificates_Create`. */
export interface VaultCertificatesCreateParams extends VaultScopeParams {
  certificateName: string;
  body: CertificateRequest;
}

/** Options accepted by `RegisteredIdentities_Delete`. */
export interface RegisteredIdentitiesDeleteParams extends VaultScopeParams {
  identityName: string;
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
const DEFAULT_API_VERSION = "2016-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Typed client for the Azure Recovery Services vault certificates and
 * registered identities API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const certificate = await client.vaultCertificatesCreate({ ... });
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

  /**
   * `PUT .../vaults/{vaultName}/certificates/{certificateName}` — uploads a
   * certificate for a resource.
   */
  async vaultCertificatesCreate(
    params: VaultCertificatesCreateParams,
    options: RequestOptions = {}
  ): Promise<VaultCertificateResponse> {
    const path =
      `${this.vaultPath(params)}` +
      `/certificates/${encodeSegment(params.certificateName, "certificateName")}`;
    const body: unknown = params.body;
    if (!isPlainObject(body)) {
      throw new Error("certificate request body must be an object");
    }
    return this.request<VaultCertificateResponse>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /**
   * `DELETE .../vaults/{vaultName}/registeredIdentities/{identityName}` —
   * unregisters the given container from the Recovery Services vault.
   */
  async registeredIdentitiesDelete(
    params: RegisteredIdentitiesDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path =
      `${this.vaultPath(params)}` +
      `/registeredIdentities/${encodeSegment(params.identityName, "identityName")}`;
    await this.request<unknown>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private vaultPath(params: VaultScopeParams): string {
    return (
      `/Subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.RecoveryServices/vaults/${encodeSegment(params.vaultName, "vaultName")}`
    );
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
