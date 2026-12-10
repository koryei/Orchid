/**
 * Zero-dependency TypeScript SDK for the Azure Instance Metadata Service
 * (`apisguru-apis-azure.com-imds-2018-10-01-swagger`).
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

/** API version accepted by every operation of this service. */
export type ApiVersion = "2018-10-01";

/** The only accepted value of the required `Metadata` request header. */
export type MetadataHeader = "true";

/** The attested document returned by `GET /attested/document`. */
export interface AttestedData {
  readonly encoding?: string;
  readonly signature?: string;
}

/** Plan information of the VM image. */
export interface PlanProperties {
  readonly name?: string;
  readonly product?: string;
  readonly publisher?: string;
}

/** One SSH public key installed on the VM. */
export interface PublicKeysProperties {
  readonly keyData?: string;
  readonly path?: string;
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

/** One network interface attached to the VM. */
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

/** Error payload returned by metadata operations. */
export interface ErrorResponse {
  readonly error?: string;
}

/** Error payload returned by identity operations. */
export interface IdentityErrorResponse {
  readonly error?: string;
  readonly error_description?: string;
}

/** Constructor options for {@link ImdsClient}. */
export interface ClientOptions {
  /** Service root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as `api-version` (default `2018-10-01`). */
  apiVersion?: ApiVersion;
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

/** Parameters of `GET /attested/document`. */
export interface AttestedDocumentParams {
  /** Up to 32 random alphanumeric characters mixed into the signature. */
  nonce?: string;
}

/** Parameters of `GET /identity/oauth2/token`. */
export interface IdentityTokenParams {
  /** Urlencoded identifier URI of the sink resource. */
  resource: string;
  /** Explicit identity by Azure AD client id. */
  client_id?: string;
  /** Explicit identity by Azure AD object id. */
  object_id?: string;
  /** Explicit identity by urlencoded ARM resource id. */
  msi_res_id?: string;
  /** Authority to request the token from. */
  authority?: string;
  /** When `true`, force a token from Azure AD instead of the internal cache. */
  bypass_cache?: "true";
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NONCE_PATTERN = /^[A-Za-z0-9]{1,32}$/;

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
  readonly apiVersion: ApiVersion;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? "2018-10-01";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /attested/document` — attested data (VM ID, plan, public key, nonce) for the VM. */
  async getAttestedDocument(
    params: AttestedDocumentParams = {},
    options: RequestOptions = {}
  ): Promise<AttestedData> {
    if (params.nonce !== undefined && !NONCE_PATTERN.test(params.nonce)) {
      throw new Error("nonce must be 1-32 alphanumeric characters");
    }
    return this.request<AttestedData>("GET", "/attested/document", { nonce: params.nonce }, options);
  }

  /** `GET /identity/info` — Azure AD tenant information of the VM identity. */
  async getIdentityInfo(options: RequestOptions = {}): Promise<IdentityInfoResponse> {
    return this.request<IdentityInfoResponse>("GET", "/identity/info", {}, options);
  }

  /** `GET /identity/oauth2/token` — access token for the requested resource. */
  async getIdentityToken(
    params: IdentityTokenParams,
    options: RequestOptions = {}
  ): Promise<IdentityTokenResponse> {
    if (params.resource.trim().length === 0) {
      throw new Error("resource must not be empty");
    }
    const identities = [params.client_id, params.object_id, params.msi_res_id].filter(
      (value) => value !== undefined
    );
    if (identities.length > 1) {
      throw new Error("client_id, object_id and msi_res_id are mutually exclusive");
    }
    return this.request<IdentityTokenResponse>(
      "GET",
      "/identity/oauth2/token",
      {
        resource: params.resource,
        client_id: params.client_id,
        object_id: params.object_id,
        msi_res_id: params.msi_res_id,
        authority: params.authority,
        bypass_cache: params.bypass_cache,
      },
      options
    );
  }

  /** `GET /instance` — compute and network metadata of the VM. */
  async getInstance(options: RequestOptions = {}): Promise<Instance> {
    return this.request<Instance>("GET", "/instance", {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
