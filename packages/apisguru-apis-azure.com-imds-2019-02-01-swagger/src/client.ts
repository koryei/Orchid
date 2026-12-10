/**
 * Zero-dependency TypeScript SDK for the Azure Instance Metadata Service
 * (`apisguru-apis-azure.com-imds-2019-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The service is reachable at the link-local address `169.254.169.254` from
 * inside an Azure virtual machine; no package is required at runtime.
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

/** Plan information of a marketplace image. */
export interface PlanProperties {
  readonly name?: string;
  readonly product?: string;
  readonly publisher?: string;
}

/** SSH public key entry of the VM. */
export interface PublicKeysProperties {
  readonly keyData?: string;
  readonly path?: string;
}

/** Compute metadata of the VM. */
export interface Compute {
  readonly azEnvironment?: string;
  readonly customData?: string;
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
  readonly sku?: string;
  readonly subscriptionId?: string;
  readonly tags?: string;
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

/** One network interface of the VM. */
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

/** Network metadata of the VM. */
export interface Network {
  readonly interface?: readonly NetworkInterface[];
}

/** Response of `GET /instance`. */
export interface Instance {
  readonly compute?: Compute;
  readonly network?: Network;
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

/** Error body returned by the metadata endpoints. */
export interface ErrorResponse {
  readonly error?: string;
}

/** Error body returned by the identity endpoints. */
export interface IdentityErrorResponse {
  readonly error?: string;
  readonly error_description?: string;
}

/** Parameters of `GET /attested/document`. */
export interface AttestedDocumentParams {
  /** Up to 32 random alphanumeric characters embedded in the signature. */
  readonly nonce?: string;
  /** Overrides the API version used by the client. */
  readonly apiVersion?: string;
}

/** Parameters of `GET /identity/oauth2/token`. */
export interface IdentityTokenParams {
  /** URL-encoded identifier URI of the sink resource. */
  readonly resource: string;
  /** Explicit user-assigned identity by Azure AD client id. */
  readonly clientId?: string;
  /** Explicit user-assigned identity by Azure AD object id. */
  readonly objectId?: string;
  /** Explicit user-assigned identity by ARM resource id. */
  readonly msiResId?: string;
  /** Authority to request the token from. */
  readonly authority?: string;
  /** When true the token must come from Azure AD, not from a cache. */
  readonly bypassCache?: boolean;
  /** Overrides the API version used by the client. */
  readonly apiVersion?: string;
}

/** Constructor options for {@link InstanceMetadataClient}. */
export interface ClientOptions {
  /** Service root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the required `api-version` query parameter. */
  apiVersion?: string;
  /** Value of the required `Metadata` header. */
  metadata?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 10000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const HEADER_VALUE_PATTERN = /^[\t\x20-\x7e]*$/;

function assertHeaderValue(name: string, value: string): string {
  if (value.length === 0 || !HEADER_VALUE_PATTERN.test(value)) {
    throw new Error(`Invalid value for header ${name}`);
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
 * const client = new InstanceMetadataClient();
 * const instance = await client.getInstanceMetadata();
 * const token = await client.getIdentityToken({ resource: "https://vault.azure.net" });
 */
export class InstanceMetadataClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly metadata: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.metadata = options.metadata ?? "true";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (!path.startsWith("/")) {
      throw new Error(`Endpoint path must be absolute: ${path}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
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

  /** `GET /attested/document` — attested data of the virtual machine. */
  async getAttestedDocument(
    params: AttestedDocumentParams = {},
    options: RequestOptions = {}
  ): Promise<AttestedData> {
    return this.request<AttestedData>(
      "/attested/document",
      { "api-version": params.apiVersion ?? this.apiVersion, nonce: params.nonce },
      options
    );
  }

  /** `GET /identity/info` — Azure AD metadata of the caller identity. */
  async getIdentityInfo(options: RequestOptions = {}): Promise<IdentityInfoResponse> {
    return this.request<IdentityInfoResponse>(
      "/identity/info",
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `GET /identity/oauth2/token` — access token for a sink resource. */
  async getIdentityToken(
    params: IdentityTokenParams,
    options: RequestOptions = {}
  ): Promise<IdentityTokenResponse> {
    if (!params.resource || params.resource.trim().length === 0) {
      throw new Error("resource is required");
    }
    if (params.bypassCache !== undefined && params.bypassCache !== true) {
      throw new Error("bypass_cache may only be omitted or set to true");
    }
    return this.request<IdentityTokenResponse>(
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

  /** `GET /instance` — compute and network metadata of the virtual machine. */
  async getInstanceMetadata(options: RequestOptions = {}): Promise<Instance> {
    return this.request<Instance>("/instance", { "api-version": this.apiVersion }, options);
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const method = "GET";
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertHeaderValue(key, value));
        }
        headers.set("Metadata", assertHeaderValue("Metadata", this.metadata));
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

/** Convenience factory mirroring `new InstanceMetadataClient(options)`. */
export function createClient(options: ClientOptions = {}): InstanceMetadataClient {
  return new InstanceMetadataClient(options);
}
