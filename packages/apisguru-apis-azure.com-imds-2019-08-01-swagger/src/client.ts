/**
 * Zero-dependency TypeScript SDK for the Azure Instance Metadata Service
 * (`apisguru-apis-azure.com-imds-2019-08-01-swagger`, API version 2019-08-01).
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
  { method: "GET", path: "/attested/document", operationId: "Attested_GetDocument" },
  { method: "GET", path: "/identity/info", operationId: "Identity_GetInfo" },
  { method: "GET", path: "/identity/oauth2/token", operationId: "Identity_GetToken" },
  { method: "GET", path: "/instance", operationId: "Instances_GetMetadata" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The attested document returned by the attestation endpoint. */
export interface AttestedData {
  /** Encoding scheme of the signature (for example `pkcs7`). */
  readonly encoding?: string;
  /** Encoded string holding the VM ID, plan information, public key, timestamp and nonce. */
  readonly signature?: string;
}

/** Error envelope returned by the metadata endpoints. */
export interface ErrorResponse {
  readonly error?: string;
}

/** Error envelope returned by the identity endpoints. */
export interface IdentityErrorResponse {
  readonly error?: string;
  readonly error_description?: string;
}

/** Information about the Azure AD tenant of the caller. */
export interface IdentityInfoResponse {
  readonly tenantId?: string;
}

/** An Azure AD access token plus its lifetime metadata. */
export interface IdentityTokenResponse {
  readonly access_token?: string;
  readonly client_id?: string;
  readonly expires_in?: string;
  readonly expires_on?: string;
  readonly ext_expires_in?: string;
  readonly msi_res_id?: string;
  readonly not_before?: string;
  readonly object_id?: string;
  readonly resource?: string;
  readonly token_type?: string;
}

/** A name/value tag pair attached to the virtual machine. */
export interface TagsProperties {
  readonly name?: string;
  readonly value?: string;
}

/** Public key material stored on the virtual machine. */
export interface PublicKeysProperties {
  readonly keyData?: string;
  readonly path?: string;
}

/** Marketplace plan information for the virtual machine image. */
export interface PlanProperties {
  readonly name?: string;
  readonly product?: string;
  readonly publisher?: string;
}

/** A virtual hard disk reference. */
export interface VirtualHardDisk {
  readonly uri?: string;
}

/** A managed disk reference. */
export interface ManagedDisk {
  readonly id?: string;
  readonly storageAccountType?: string;
}

/** Source user image virtual hard disk. */
export interface DiskImage {
  readonly uri?: string;
}

/** Ephemeral disk settings. */
export interface DiffDiskSettings {
  readonly option?: string;
}

/** Disk encryption settings. */
export interface EncryptionSettings {
  readonly enabled?: string;
}

/** OS image reference. */
export interface ImageReference {
  readonly id?: string;
  readonly offer?: string;
  readonly publisher?: string;
  readonly sku?: string;
  readonly version?: string;
}

/** A data disk attached to the virtual machine. */
export interface DataDisk {
  readonly caching?: string;
  readonly createOption?: string;
  readonly diskSizeGB?: string;
  readonly image?: DiskImage;
  readonly lun?: string;
  readonly managedDisk?: ManagedDisk;
  readonly name?: string;
  readonly vhd?: VirtualHardDisk;
  readonly writeAcceleratorEnabled?: string;
}

/** The OS disk of the virtual machine. */
export interface OsDisk {
  readonly caching?: string;
  readonly createOption?: string;
  readonly diffDiskSettings?: DiffDiskSettings;
  readonly diskSizeGB?: string;
  readonly encryptionSettings?: EncryptionSettings;
  readonly image?: DiskImage;
  readonly managedDisk?: ManagedDisk;
  readonly name?: string;
  readonly osType?: string;
  readonly vhd?: VirtualHardDisk;
  readonly writeAcceleratorEnabled?: string;
}

/** Storage profile of the virtual machine. */
export interface StorageProfile {
  readonly dataDisks?: readonly DataDisk[];
  readonly imageReference?: ImageReference;
  readonly osDisk?: OsDisk;
}

/** Compute metadata of the virtual machine. */
export interface Compute {
  readonly azEnvironment?: string;
  readonly location?: string;
  readonly name?: string;
  readonly offer?: string;
  readonly osType?: string;
  readonly placementGroupId?: string;
  readonly plan?: PlanProperties;
  readonly platformFaultDomain?: string;
  readonly platformUpdateDomain?: string;
  readonly provider?: string;
  readonly publicKeys?: readonly PublicKeysProperties[];
  readonly publisher?: string;
  readonly resourceGroupName?: string;
  readonly resourceId?: string;
  readonly sku?: string;
  readonly storageProfile?: StorageProfile;
  readonly subscriptionId?: string;
  readonly tags?: string;
  readonly tagsList?: readonly TagsProperties[];
  readonly version?: string;
  readonly vmId?: string;
  readonly vmScaleSetName?: string;
  readonly vmSize?: string;
  readonly zone?: string;
}

/** IPv4 properties of a network interface. */
export interface Ipv4Properties {
  readonly privateIpAddress?: string;
  readonly publicIpAddress?: string;
}

/** IPv6 properties of a network interface. */
export interface Ipv6Properties {
  readonly privateIpAddress?: string;
}

/** Subnet properties of a network interface. */
export interface SubnetProperties {
  readonly address?: string;
  readonly prefix?: string;
}

/** One network interface of the virtual machine. */
export interface NetworkInterface {
  readonly ipv4?: {
    readonly ipAddress?: readonly Ipv4Properties[];
    readonly subnet?: readonly SubnetProperties[];
  };
  readonly ipv6?: {
    readonly ipAddress?: readonly Ipv6Properties[];
  };
  readonly macAddress?: string;
}

/** Network metadata of the virtual machine. */
export interface Network {
  readonly interface?: readonly NetworkInterface[];
}

/** Instance metadata returned by `GET /instance`. */
export interface Instance {
  readonly compute?: Compute;
  readonly network?: Network;
}

/** Shared parameters accepted by every operation. */
export interface CommonParams {
  /** API version; defaults to the client `apiVersion` (2019-08-01). */
  apiVersion?: string;
}

/** Parameters accepted by {@link ImdsClient.getAttestedDocument}. */
export interface AttestedParams extends CommonParams {
  /** Up to 32 random alphanumeric characters echoed inside the signed document. */
  nonce?: string;
}

/** Parameters accepted by {@link ImdsClient.getToken}. */
export interface TokenParams extends CommonParams {
  /** Urlencoded identifier URI of the sink resource for the requested token. */
  resource: string;
  /** Explicit identity by Azure AD client id. */
  clientId?: string;
  /** Explicit identity by Azure AD object id. */
  objectId?: string;
  /** Explicit identity by urlencoded ARM resource id. */
  msiResId?: string;
  /** Authority to request Azure AD tokens from. */
  authority?: string;
  /** When true, the token is fetched from Azure AD instead of the internal cache. */
  bypassCache?: boolean;
}

/** Constructor options for {@link ImdsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** API version sent as `api-version` (default `2019-08-01`). */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "http://169.254.169.254/metadata";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
 * Typed client for the Azure Instance Metadata Service.
 *
 * @example
 * const client = new ImdsClient();
 * const instance = await client.getInstance();
 */
export class ImdsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n]/.test(path)) {
      throw new Error("Invalid CRLF sequence in path");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /attested/document` — attested data for the virtual machine. */
  async getAttestedDocument(params: AttestedParams = {}, options: RequestOptions = {}): Promise<AttestedData> {
    return this.request<AttestedData>(
      "GET",
      "/attested/document",
      { "api-version": params.apiVersion ?? this.apiVersion, nonce: params.nonce },
      options
    );
  }

  /** `GET /identity/info` — Azure AD metadata of the caller identity. */
  async getIdentityInfo(params: CommonParams = {}, options: RequestOptions = {}): Promise<IdentityInfoResponse> {
    return this.request<IdentityInfoResponse>(
      "GET",
      "/identity/info",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /identity/oauth2/token` — Azure AD token for a sink resource. */
  async getToken(params: TokenParams, options: RequestOptions = {}): Promise<IdentityTokenResponse> {
    return this.request<IdentityTokenResponse>(
      "GET",
      "/identity/oauth2/token",
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        resource: params.resource,
        client_id: params.clientId,
        object_id: params.objectId,
        msi_res_id: params.msiResId,
        authority: params.authority,
        bypass_cache: params.bypassCache === true ? "true" : undefined,
      },
      options
    );
  }

  /** `GET /instance` — instance metadata for the virtual machine. */
  async getInstance(params: CommonParams = {}, options: RequestOptions = {}): Promise<Instance> {
    return this.request<Instance>("GET", "/instance", { "api-version": params.apiVersion ?? this.apiVersion }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        headers.set("Metadata", "true");
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new ImdsClient(options)`. */
export function createClient(options: ClientOptions = {}): ImdsClient {
  return new ImdsClient(options);
}
