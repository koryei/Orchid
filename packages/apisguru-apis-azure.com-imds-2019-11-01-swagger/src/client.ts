/**
 * Zero-dependency TypeScript SDK for the Azure Instance Metadata Service (IMDS)
 * API (`apisguru-apis-azure.com-imds-2019-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the IMDS OpenAPI document. */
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

/** This is the encoding scheme of the signature. */
export interface AttestedData {
  readonly encoding?: string;
  readonly signature?: string;
}

/** This is the response from the Identity_GetInfo operation. */
export interface IdentityInfoResponse {
  readonly tenantId?: string;
}

/** This is the response from the Identity_GetToken operation. */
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

/** This is the response from an IMDS operation in the case an error occurs. */
export interface ErrorResponse {
  readonly error?: string;
}

/** This is the response from an Identity operation in the case an error occurs. */
export interface IdentityErrorResponse {
  readonly error?: string;
  readonly error_description?: string;
}

/** Compute Metadata. */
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

/** This contains the data about the plan. */
export interface PlanProperties {
  readonly name?: string;
  readonly product?: string;
  readonly publisher?: string;
}

/** This contains the data about the public key. */
export interface PublicKeysProperties {
  readonly keyData?: string;
  readonly path?: string;
}

/** This contains the data about the storage disks associated with the VM. */
export interface StorageProfile {
  readonly dataDisks?: readonly DataDisk[];
  readonly imageReference?: ImageReference;
  readonly osDisk?: OsDisk;
}

/** This contains information about the data disk. */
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

/** This contains information about the OS image. */
export interface ImageReference {
  readonly id?: string;
  readonly offer?: string;
  readonly publisher?: string;
  readonly sku?: string;
  readonly version?: string;
}

/** This contains information about the OS disk used by the VM. */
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

/** This is the ephemeral disk settings. */
export interface DiffDiskSettings {
  readonly option?: string;
}

/** This is the encryption settings for the disk. */
export interface EncryptionSettings {
  readonly enabled?: string;
}

/** This is the source user image virtual hard disk. */
export interface DiskImage {
  readonly uri?: string;
}

/** This is managed disk parameters. */
export interface ManagedDisk {
  readonly id?: string;
  readonly storageAccountType?: string;
}

/** This is the virtual hard disk. */
export interface VirtualHardDisk {
  readonly uri?: string;
}

/** Network Metadata. */
export interface Network {
  readonly interface?: readonly NetworkInterface[];
}

/** This contains data about the network interface. */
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

/** This contains the IPv4 properties. */
export interface Ipv4Properties {
  readonly privateIpAddress?: string;
  readonly publicIpAddress?: string;
}

/** This contains the IPv6 properties. */
export interface Ipv6Properties {
  readonly privateIpAddress?: string;
}

/** This contains the properties of the subnet. */
export interface SubnetProperties {
  readonly address?: string;
  readonly prefix?: string;
}

/** This is the response from the Instance_GetMetadata operation. */
export interface Instance {
  readonly compute?: Compute;
  readonly network?: Network;
}

/** Query parameters of the identity token operation. */
export interface TokenParams {
  /** Urlencoded identifier URI of the sink resource for the requested token. */
  readonly resource: string;
  /** Explicit identity by Azure AD client id. */
  readonly client_id?: string;
  /** Explicit identity by Azure AD object id. */
  readonly object_id?: string;
  /** Explicit identity by urlencoded ARM resource id. */
  readonly msi_res_id?: string;
  /** Authority to request AAD tokens from. */
  readonly authority?: string;
  /** When provided the value must be "true": bypass the internal token cache. */
  readonly bypass_cache?: "true";
}

/** Constructor options for {@link ImdsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-11-01`. */
  apiVersion?: string;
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

/** Error thrown for non-2xx responses. */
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
const DEFAULT_API_VERSION = "2019-11-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly signal?: AbortSignal;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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

/**
 * Typed client for the Azure Instance Metadata Service.
 *
 * @example
 * const client = new ImdsClient();
 * const instance = await client.getInstanceMetadata();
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
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rejectUnsafe(path.startsWith("/") ? path : `/${path}`, "path");
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /** `GET /attested/document` - attested data for the virtual machine. */
  async getAttestedDocument(
    params: { readonly nonce?: string } = {},
    options: RequestOptions = {}
  ): Promise<AttestedData> {
    return this.send<AttestedData>("GET", "/attested/document", {
      query: { nonce: params.nonce },
      signal: options.signal,
    });
  }

  /** `GET /identity/info` - information about the managed identity. */
  async getIdentityInfo(options: RequestOptions = {}): Promise<IdentityInfoResponse> {
    return this.send<IdentityInfoResponse>("GET", "/identity/info", { signal: options.signal });
  }

  /** `GET /identity/oauth2/token` - an Azure AD access token for a resource. */
  async getIdentityToken(params: TokenParams, options: RequestOptions = {}): Promise<IdentityTokenResponse> {
    return this.send<IdentityTokenResponse>("GET", "/identity/oauth2/token", {
      query: {
        resource: params.resource,
        client_id: params.client_id,
        object_id: params.object_id,
        msi_res_id: params.msi_res_id,
        authority: params.authority,
        bypass_cache: params.bypass_cache,
      },
      signal: options.signal,
    });
  }

  /** `GET /instance` - instance metadata for the virtual machine. */
  async getInstanceMetadata(options: RequestOptions = {}): Promise<Instance> {
    return this.send<Instance>("GET", "/instance", { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Metadata", "true");
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
