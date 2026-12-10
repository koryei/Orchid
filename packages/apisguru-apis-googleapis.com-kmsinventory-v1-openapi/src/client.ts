/**
 * Zero-dependency TypeScript SDK for the Google Cloud KMS Inventory API
 * (`apisguru-apis-googleapis.com-kmsinventory-v1-openapi`).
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
    method: "GET",
    path: "/v1/{name}/protectedResourcesSummary",
    operationId:
      "kmsinventory.projects.locations.keyRings.cryptoKeys.getProtectedResourcesSummary",
  },
  {
    method: "GET",
    path: "/v1/{parent}/cryptoKeys",
    operationId: "kmsinventory.projects.cryptoKeys.list",
  },
  {
    method: "GET",
    path: "/v1/{scope}/protectedResources:search",
    operationId: "kmsinventory.organizations.protectedResources.search",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Value accepted as a path parameter (Google resource names may contain `/`). */
export type PathValue = string | number;

/** Query parameters shared by every method of this API. */
export interface CommonQuery {
  /** V1 error format. */
  readonly "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  readonly access_token?: string;
  /** Data format for response. */
  readonly alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  readonly callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: string;
  /** API key identifying the calling project. */
  readonly key?: string;
  /** OAuth 2.0 token for the current user. */
  readonly oauth_token?: string;
  /** Returns the response with indentation and line breaks. */
  readonly prettyPrint?: boolean;
  /** Arbitrary string (max 40 chars) used for quota accounting. */
  readonly quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  readonly upload_protocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  readonly uploadType?: string;
}

/** Parameters for `GET /v1/{name}/protectedResourcesSummary`. */
export interface GetProtectedResourcesSummaryParams extends CommonQuery {
  /** Required. Full CryptoKey resource name, e.g. `projects/p/locations/l/keyRings/r/cryptoKeys/k`. */
  readonly name: string;
}

/** Parameters for `GET /v1/{parent}/cryptoKeys`. */
export interface ListCryptoKeysParams extends CommonQuery {
  /** Required. Google Cloud project, in the format `projects/*`. */
  readonly parent: string;
  /** Maximum number of keys to return (server caps this at 1000). */
  readonly pageSize?: number;
  /** Token from a previous page of results. */
  readonly pageToken?: string;
}

/** Parameters for `GET /v1/{scope}/protectedResources:search`. */
export interface SearchProtectedResourcesParams extends CommonQuery {
  /** Required. Organization resource name, e.g. `organizations/123`. */
  readonly scope: string;
  /** Required. The CryptoKey resource name used to protect the resources. */
  readonly cryptoKey?: string;
  /** Maximum number of resources to return (server caps this at 500). */
  readonly pageSize?: number;
  /** Token from a previous page of results. */
  readonly pageToken?: string;
  /** Resource type filters; regular expressions are supported. */
  readonly resourceTypes?: readonly string[];
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller-owned abort signal forwarded to the in-flight request. */
  readonly signal?: AbortSignal;
}

/** An HSM attestation certificate chain set. */
export interface KeyOperationAttestationCertificateChains {
  readonly caviumCerts?: readonly string[];
  readonly googleCardCerts?: readonly string[];
  readonly googlePartitionCerts?: readonly string[];
}

/** Attestation emitted by the HSM for a key operation. */
export interface KeyOperationAttestation {
  readonly certChains?: KeyOperationAttestationCertificateChains;
  readonly content?: string;
  readonly format?: string;
}

/** Options specific to EXTERNAL and EXTERNAL_VPC protection levels. */
export interface ExternalProtectionLevelOptions {
  readonly ekmConnectionKeyPath?: string;
  readonly externalKeyUri?: string;
}

/** One version of a CryptoKey. */
export interface CryptoKeyVersion {
  readonly algorithm?: string;
  readonly attestation?: KeyOperationAttestation;
  readonly createTime?: string;
  readonly destroyEventTime?: string;
  readonly destroyTime?: string;
  readonly externalDestructionFailureReason?: string;
  readonly externalProtectionLevelOptions?: ExternalProtectionLevelOptions;
  readonly generateTime?: string;
  readonly generationFailureReason?: string;
  readonly importFailureReason?: string;
  readonly importJob?: string;
  readonly importTime?: string;
  readonly name?: string;
  readonly protectionLevel?: string;
  readonly reimportEligible?: boolean;
  readonly state?: string;
}

/** Template applied to newly created CryptoKeyVersions. */
export interface CryptoKeyVersionTemplate {
  readonly algorithm?: string;
  readonly protectionLevel?: string;
}

/** A logical Cloud KMS key made of zero or more versions. */
export interface CryptoKey {
  readonly createTime?: string;
  readonly cryptoKeyBackend?: string;
  readonly destroyScheduledDuration?: string;
  readonly importOnly?: boolean;
  readonly labels?: Readonly<Record<string, string>>;
  readonly name?: string;
  readonly nextRotationTime?: string;
  readonly primary?: CryptoKeyVersion;
  readonly purpose?: string;
  readonly rotationPeriod?: string;
  readonly versionTemplate?: CryptoKeyVersionTemplate;
}

/** Response for `GET /v1/{parent}/cryptoKeys`. */
export interface ListCryptoKeysResponse {
  readonly cryptoKeys?: readonly CryptoKey[];
  readonly nextPageToken?: string;
}

/** Aggregate usage information for one CryptoKey. */
export interface ProtectedResourcesSummary {
  readonly cloudProducts?: Readonly<Record<string, string>>;
  readonly locations?: Readonly<Record<string, string>>;
  readonly name?: string;
  readonly projectCount?: number;
  readonly resourceCount?: string;
  readonly resourceTypes?: Readonly<Record<string, string>>;
}

/** Metadata about a resource protected by a Cloud KMS key. */
export interface ProtectedResource {
  readonly cloudProduct?: string;
  readonly createTime?: string;
  readonly cryptoKeyVersion?: string;
  readonly cryptoKeyVersions?: readonly string[];
  readonly labels?: Readonly<Record<string, string>>;
  readonly location?: string;
  readonly name?: string;
  readonly project?: string;
  readonly projectId?: string;
  readonly resourceType?: string;
}

/** Response for `GET /v1/{scope}/protectedResources:search`. */
export interface SearchProtectedResourcesResponse {
  readonly nextPageToken?: string;
  readonly protectedResources?: readonly ProtectedResource[];
}

/** Constructor options for {@link KmsInventoryClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  readonly baseUrl?: string;
  /** OAuth bearer token sent as `Authorization` (never placed in the URL). */
  readonly accessToken?: string;
  /** API key sent as the `X-Goog-Api-Key` header. */
  readonly apiKey?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://kmsinventory.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const SEGMENT_RE = /^[A-Za-z0-9._~@:-]+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validate and normalise a Google resource name used as a path parameter.
 * Slashes are allowed as segment separators; traversal is rejected.
 */
function encodePathParam(label: string, value: PathValue): string {
  const raw = String(value).trim();
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\r\n\\?#%]/.test(raw)) {
    throw new Error(`Unsafe path parameter ${label}: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter ${label}: ${raw}`);
    }
    if (!SEGMENT_RE.test(segment)) {
      throw new Error(`Unsafe path parameter ${label}: ${raw}`);
    }
  }
  return segments.join("/");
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
 * Typed client for the Cloud KMS Inventory API.
 *
 * @example
 * const client = new KmsInventoryClient({ accessToken: process.env.TOKEN });
 * const page = await client.listCryptoKeys({ parent: "projects/my-project" });
 */
export class KmsInventoryClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, PathValue>> = {},
    query?: Readonly<Record<string, QueryValue>>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(key, value);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${prefix}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /v1/{name}/protectedResourcesSummary` — aggregate information about the
   * resources protected by the given Cloud KMS CryptoKey.
   */
  async getProtectedResourcesSummary(
    params: GetProtectedResourcesSummaryParams,
    options: RequestOptions = {}
  ): Promise<ProtectedResourcesSummary> {
    const { name, ...query } = params;
    return this.request<ProtectedResourcesSummary>(
      "GET",
      "/v1/{name}/protectedResourcesSummary",
      { name },
      query,
      options
    );
  }

  /** `GET /v1/{parent}/cryptoKeys` — cryptographic keys managed by Cloud KMS in a project. */
  async listCryptoKeys(
    params: ListCryptoKeysParams,
    options: RequestOptions = {}
  ): Promise<ListCryptoKeysResponse> {
    const { parent, ...query } = params;
    return this.request<ListCryptoKeysResponse>(
      "GET",
      "/v1/{parent}/cryptoKeys",
      { parent },
      query,
      options
    );
  }

  /**
   * `GET /v1/{scope}/protectedResources:search` — metadata about the resources
   * protected by a CryptoKey within an organization.
   */
  async searchProtectedResources(
    params: SearchProtectedResourcesParams,
    options: RequestOptions = {}
  ): Promise<SearchProtectedResourcesResponse> {
    const { scope, ...query } = params;
    return this.request<SearchProtectedResourcesResponse>(
      "GET",
      "/v1/{scope}/protectedResources:search",
      { scope },
      query,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Readonly<Record<string, PathValue>>,
    query: Readonly<Record<string, QueryValue>> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.apiKey !== undefined) {
          headers.set("X-Goog-Api-Key", sanitizeHeaderValue(this.apiKey));
        }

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

/** Convenience factory mirroring `new KmsInventoryClient(options)`. */
export function createClient(options: ClientOptions = {}): KmsInventoryClient {
  return new KmsInventoryClient(options);
}
