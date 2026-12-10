/**
 * Zero-dependency TypeScript SDK for the Azure Instance Metadata Service
 * (`apisguru-apis-azure.com-imds-2019-08-15-swagger`).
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

/** Response of `GET /attested/document`. */
export interface AttestedData {
  readonly encoding?: string;
  readonly signature?: string;
}

/** Response of `GET /identity/info`. */
export interface IdentityInfoResponse {
  readonly tenantId?: string;
}

/** Response of `GET /identity/oauth2/token`. */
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

/** Plan information of an Azure Marketplace image. */
export interface PlanProperties {
  readonly name?: string;
  readonly product?: string;
  readonly publisher?: string;
}

/** SSH public key registered on the virtual machine. */
export interface PublicKeysProperties {
  readonly keyData?: string;
  readonly path?: string;
}

/** Virtual hard disk reference. */
export interface VirtualHardDisk {
  readonly uri?: string;
}

/** Source user image virtual hard disk. */
export interface DiskImage {
  readonly uri?: string;
}

/** Managed disk parameters. */
export interface ManagedDisk {
  readonly id?: string;
  readonly storageAccountType?: string;
}

/** Ephemeral disk settings. */
export interface DiffDiskSettings {
  readonly option?: string;
}

/** Disk encryption settings. */
export interface EncryptionSettings {
  readonly enabled?: string;
}

/** Reference to the OS image. */
export interface ImageReference {
  readonly id?: string;
  readonly offer?: string;
  readonly publisher?: string;
  readonly sku?: string;
  readonly version?: string;
}

/** Data disk attached to the VM. */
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

/** OS disk used by the VM. */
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

/** Storage disks associated with the VM. */
export interface StorageProfile {
  readonly dataDisks?: readonly DataDisk[];
  readonly imageReference?: ImageReference;
  readonly osDisk?: OsDisk;
}

/** Compute metadata of the VM. */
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
  readonly version?: string;
  readonly vmId?: string;
  readonly vmScaleSetName?: string;
  readonly vmSize?: string;
  readonly zone?: string;
}

/** IPv4 address details of a network interface. */
export interface Ipv4Properties {
  readonly privateIpAddress?: string;
  readonly publicIpAddress?: string;
}

/** IPv6 address details of a network interface. */
export interface Ipv6Properties {
  readonly privateIpAddress?: string;
}

/** Subnet details of a network interface. */
export interface SubnetProperties {
  readonly address?: string;
  readonly prefix?: string;
}

/** A single network interface of the VM. */
export interface NetworkInterface {
  readonly ipv4?: {
    readonly ipAddress?: readonly Ipv4Properties[];
    readonly subnet?: readonly SubnetProperties[];
  };
  readonly ipv6?: { readonly ipAddress?: readonly Ipv6Properties[] };
  readonly macAddress?: string;
}

/** Network metadata of the VM. */
export interface Network {
  readonly interface?: readonly NetworkInterface[];
}

/** Response of `GET /instance`. */
export interface Instance {
  readonly compute?: Compute;
  readonly network?: Network;
}

/** Parameters shared by every IMDS operation. */
export interface ImdsParams {
  /** API version, defaults to `2019-08-15`. */
  apiVersion?: string;
}

/** Parameters of `GET /attested/document`. */
export interface AttestedDocumentParams extends ImdsParams {
  /** Up to 32 random alphanumeric characters mixed into the signature. */
  nonce?: string;
}

/** Parameters of `GET /identity/oauth2/token`. */
export interface IdentityTokenParams extends ImdsParams {
  /** Urlencoded identifier URI of the sink resource. */
  resource: string;
  /** Explicit identity by Azure AD client id. */
  clientId?: string;
  /** Explicit identity by Azure AD object id. */
  objectId?: string;
  /** Explicit identity by urlencoded ARM resource id. */
  msiResId?: string;
  /** Authority to request Azure AD tokens from. */
  authority?: string;
  /** When `true`, bypass the internal token cache. */
  bypassCache?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://169.254.169.254/metadata";
const DEFAULT_API_VERSION = "2019-08-15";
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
 * const client = new OrchidClient();
 * const instance = await client.getInstance();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /attested/document` — attested VM data signed by the platform. */
  async getAttestedDocument(
    params: AttestedDocumentParams = {},
    options: RequestOptions = {}
  ): Promise<AttestedData> {
    return this.request<AttestedData>(
      "/attested/document",
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION, nonce: params.nonce },
      options
    );
  }

  /** `GET /identity/info` — Azure AD tenant of the managed identity. */
  async getIdentityInfo(params: ImdsParams = {}, options: RequestOptions = {}): Promise<IdentityInfoResponse> {
    return this.request<IdentityInfoResponse>(
      "/identity/info",
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      options
    );
  }

  /** `GET /identity/oauth2/token` — Azure AD access token for a resource. */
  async getIdentityToken(
    params: IdentityTokenParams,
    options: RequestOptions = {}
  ): Promise<IdentityTokenResponse> {
    return this.request<IdentityTokenResponse>(
      "/identity/oauth2/token",
      {
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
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
  async getInstance(params: ImdsParams = {}, options: RequestOptions = {}): Promise<Instance> {
    return this.request<Instance>("/instance", { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }, options);
  }

  private async request<T>(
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

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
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
