/**
 * Zero-dependency TypeScript SDK for the Azure Instance Metadata Service
 * (`apisguru-apis-azure.com-imds-2019-03-11-swagger`).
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

/** The attested document returned by `Attested_GetDocument`. */
export interface AttestedData {
  /** This is the encoding scheme of the signature. */
  readonly encoding?: string;
  /** Encoded string containing the VM ID, plan information, public key, timestamp and nonce. */
  readonly signature?: string;
}

/** This contains the data about the plan. */
export interface PlanProperties {
  /** This is the Plan ID. */
  readonly name?: string;
  /** This is the product of the image from the Marketplace. */
  readonly product?: string;
  /** This is the publisher ID. */
  readonly publisher?: string;
}

/** This contains the data about the public key. */
export interface PublicKeysProperties {
  /** This is the SSH public key certificate used to authenticate with the VM. */
  readonly keyData?: string;
  /** This specifies the full path on the VM where the SSH public key is stored. */
  readonly path?: string;
}

/** Compute Metadata. */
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
  readonly resourceId?: string;
  readonly sku?: string;
  readonly subscriptionId?: string;
  readonly tags?: string;
  readonly version?: string;
  readonly vmId?: string;
  readonly vmScaleSetName?: string;
  readonly vmSize?: string;
  readonly zone?: string;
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

/** Network Metadata. */
export interface Network {
  readonly interface?: readonly NetworkInterface[];
}

/** This is the response from the `Instances_GetMetadata` operation. */
export interface Instance {
  readonly compute?: Compute;
  readonly network?: Network;
}

/** This is the response from an operation in the case an error occurs. */
export interface ErrorResponse {
  /** Error message indicating why the operation failed. */
  readonly error?: string;
}

/** Error codes reported by the Identity endpoints. */
export type IdentityErrorCode =
  | "invalid_request"
  | "unauthorized_client"
  | "access_denied"
  | "unsupported_response_type"
  | "invalid_scope"
  | "server_error"
  | "service_unavailable"
  | "bad_request"
  | "forbidden"
  | "not_found"
  | "method_not_allowed"
  | "too_many_requests";

/** This is the response from an Identity operation in the case an error occurs. */
export interface IdentityErrorResponse {
  /** Error code. */
  readonly error?: IdentityErrorCode;
  /** Error message indicating why the operation failed. */
  readonly error_description?: string;
}

/** This is the response from the `Identity_GetInfo` operation. */
export interface IdentityInfoResponse {
  /** This is the AAD tenantId of the identity of the caller. */
  readonly tenantId?: string;
}

/** This is the response from the `Identity_GetToken` operation. */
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the service endpoint of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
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
  signal?: AbortSignal;
}

/** Options accepted by `Attested_GetDocument`. */
export interface AttestedGetDocumentParams {
  /** Up to 32 random alphanumeric characters mixed into the attested payload. */
  nonce?: string;
  apiVersion?: string;
}

/** Options accepted by `Identity_GetInfo`. */
export interface IdentityGetInfoParams {
  apiVersion?: string;
}

/** Values accepted by the `bypass_cache` query parameter. */
export type BypassCache = "true";

/** Options accepted by `Identity_GetToken`. */
export interface IdentityGetTokenParams {
  /** Urlencoded identifier URI of the sink resource for the requested token. */
  resource: string;
  apiVersion?: string;
  client_id?: string;
  object_id?: string;
  msi_res_id?: string;
  authority?: string;
  bypass_cache?: BypassCache;
}

/** Options accepted by `Instances_GetMetadata`. */
export interface InstancesGetMetadataParams {
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-03-11";
const METADATA_HEADER = "true";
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
 * const instance = await client.instancesGetMetadata();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("://") || relative.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET /attested/document` — get attested data for the virtual machine. */
  async attestedGetDocument(
    params: AttestedGetDocumentParams = {},
    options: RequestOptions = {}
  ): Promise<AttestedData> {
    return this.request<AttestedData>(
      "GET",
      "/attested/document",
      { "api-version": params.apiVersion ?? this.apiVersion, nonce: params.nonce },
      options
    );
  }

  /** `GET /identity/info` — get information about AAD metadata. */
  async identityGetInfo(
    params: IdentityGetInfoParams = {},
    options: RequestOptions = {}
  ): Promise<IdentityInfoResponse> {
    return this.request<IdentityInfoResponse>(
      "GET",
      "/identity/info",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /identity/oauth2/token` — get a token from Azure AD. */
  async identityGetToken(
    params: IdentityGetTokenParams,
    options: RequestOptions = {}
  ): Promise<IdentityTokenResponse> {
    if (params.resource.length === 0) {
      throw new Error("Missing required query parameter: resource");
    }
    return this.request<IdentityTokenResponse>(
      "GET",
      "/identity/oauth2/token",
      {
        "api-version": params.apiVersion ?? this.apiVersion,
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

  /** `GET /instance` — get instance metadata for the virtual machine. */
  async instancesGetMetadata(
    params: InstancesGetMetadataParams = {},
    options: RequestOptions = {}
  ): Promise<Instance> {
    return this.request<Instance>(
      "GET",
      "/instance",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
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
        headers.set("Accept", "application/json");
        headers.set("Metadata", METADATA_HEADER);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
