/**
 * Zero-dependency TypeScript SDK for the Google Cloud KMS API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-cloudkms-v1-openapi.json`.
 */
import type {
  AsymmetricDecryptRequest,
  AsymmetricDecryptResponse,
  AsymmetricSignRequest,
  AsymmetricSignResponse,
  CommonQueryParams,
  CryptoKey,
  CryptoKeyVersion,
  CryptoKeyVersionView,
  DecryptRequest,
  DecryptResponse,
  DestroyCryptoKeyVersionRequest,
  EkmConnection,
  EncryptRequest,
  EncryptResponse,
  GenerateRandomBytesRequest,
  GenerateRandomBytesResponse,
  ImportCryptoKeyVersionRequest,
  ImportJob,
  KeyRing,
  ListCryptoKeyVersionsResponse,
  ListCryptoKeysResponse,
  ListEkmConnectionsResponse,
  ListImportJobsResponse,
  ListKeyRingsResponse,
  ListLocationsResponse,
  MacSignRequest,
  MacSignResponse,
  MacVerifyRequest,
  MacVerifyResponse,
  Policy,
  PublicKey,
  RawDecryptRequest,
  RawDecryptResponse,
  RawEncryptRequest,
  RawEncryptResponse,
  RestoreCryptoKeyVersionRequest,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  UpdateCryptoKeyPrimaryVersionRequest,
  VerifyConnectivityResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link CloudKmsClient}. */
export interface CloudKmsClientOptions {
  /** API root, defaults to `https://cloudkms.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth bearer token. Prefer {@link CloudKmsClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; undefined values are dropped. */
  query?: object;
  /** JSON body, string body or pre-built `BodyInit`. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
}

/** A value that can be serialised into a query string. */
type QueryValue = string | number | boolean | undefined;

/** Query parameters for `projects.locations.list`. */
export type ListLocationsQuery = CommonQueryParams & {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `cryptoKeyVersions.patch`. */
export type UpdateCryptoKeyVersionQuery = CommonQueryParams & { updateMask?: string };

/** Query parameters for `cryptoKeyVersions.list`. */
export type ListCryptoKeyVersionsQuery = CommonQueryParams & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  view?: CryptoKeyVersionView;
};

/** Query parameters for `cryptoKeys.list`. */
export type ListCryptoKeysQuery = CommonQueryParams & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
  versionView?: CryptoKeyVersionView;
};

/** Query parameters for `cryptoKeys.create`. */
export type CreateCryptoKeyQuery = CommonQueryParams & {
  cryptoKeyId?: string;
  skipInitialVersionCreation?: boolean;
};

/** Query parameters for `ekmConnections.list`. */
export type ListEkmConnectionsQuery = CommonQueryParams & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `ekmConnections.create`. */
export type CreateEkmConnectionQuery = CommonQueryParams & { ekmConnectionId?: string };

/** Query parameters for `importJobs.list`. */
export type ListImportJobsQuery = CommonQueryParams & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `importJobs.create`. */
export type CreateImportJobQuery = CommonQueryParams & { importJobId?: string };

/** Query parameters for `keyRings.list`. */
export type ListKeyRingsQuery = CommonQueryParams & {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters for `keyRings.create`. */
export type CreateKeyRingQuery = CommonQueryParams & { keyRingId?: string };

/** Query parameters for `getIamPolicy`. */
export type GetIamPolicyQuery = CommonQueryParams & { "options.requestedPolicyVersion"?: number };

/** Error thrown for any non-2xx response or transport failure. */
export class CloudKmsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Server hinted delay before retrying, in milliseconds. */
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudKmsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** Default API root of the Cloud KMS discovery document. */
export const CLOUD_KMS_BASE_URL = "https://cloudkms.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name (`projects/p/locations/l/keyRings/r`) for use
 * inside a URL path: each `/`-separated segment is percent-encoded, while any
 * empty, `.` or `..` segment, backslash or pre-encoded `%` is rejected so a
 * value can never escape the intended path.
 */
export function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter segment in: ${raw}`);
    }
    if (segment.includes("\\") || segment.includes("%")) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/** Normalises a loose query object into a flat record of serialisable values. */
export function toQueryRecord(input: object | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (!input) {
    return out;
  }
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: object
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourceName(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  for (const [key, value] of Object.entries(toQueryRecord(query))) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud KMS API v1. */
export class CloudKmsClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: CloudKmsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? CLOUD_KMS_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        const retryable = err instanceof CloudKmsApiError ? RETRYABLE_STATUS.has(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable) {
          throw err;
        }
        const hinted =
          err instanceof CloudKmsApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, rejectHeaderInjection(value));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    const body = opts.body;
    if (body !== undefined) {
      if (typeof body === "string" || body instanceof Uint8Array || body instanceof FormData || body instanceof URLSearchParams) {
        payload = body as BodyInit;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new CloudKmsApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- randomness ---------------------------------------------------------

  /** `POST /v1/{location}:generateRandomBytes` - Generates random bytes in a location. */
  generateRandomBytes(
    location: string,
    body: GenerateRandomBytesRequest,
    query?: CommonQueryParams
  ): Promise<GenerateRandomBytesResponse> {
    return this.request<GenerateRandomBytesResponse>("POST", "/v1/{location}:generateRandomBytes", {
      pathParams: { location },
      body,
      query,
    });
  }

  // ---- import jobs --------------------------------------------------------

  /** `GET /v1/{name}` - Returns metadata for a given ImportJob. */
  getImportJob(name: string, query?: CommonQueryParams): Promise<ImportJob> {
    return this.request<ImportJob>("GET", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `GET /v1/{parent}/importJobs` - Lists ImportJobs of a KeyRing. */
  listImportJobs(parent: string, query?: ListImportJobsQuery): Promise<ListImportJobsResponse> {
    return this.request<ListImportJobsResponse>("GET", "/v1/{parent}/importJobs", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/importJobs` - Creates an ImportJob within a KeyRing. */
  createImportJob(parent: string, body: ImportJob, query?: CreateImportJobQuery): Promise<ImportJob> {
    return this.request<ImportJob>("POST", "/v1/{parent}/importJobs", { pathParams: { parent }, body, query });
  }

  // ---- key versions -------------------------------------------------------

  /** `PATCH /v1/{name}` - Updates a CryptoKeyVersion's metadata. */
  updateCryptoKeyVersion(
    name: string,
    body: CryptoKeyVersion,
    query?: UpdateCryptoKeyVersionQuery
  ): Promise<CryptoKeyVersion> {
    return this.request<CryptoKeyVersion>("PATCH", "/v1/{name}", { pathParams: { name }, body, query });
  }

  /** `GET /v1/{parent}/cryptoKeyVersions` - Lists CryptoKeyVersions. */
  listCryptoKeyVersions(parent: string, query?: ListCryptoKeyVersionsQuery): Promise<ListCryptoKeyVersionsResponse> {
    return this.request<ListCryptoKeyVersionsResponse>("GET", "/v1/{parent}/cryptoKeyVersions", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/cryptoKeyVersions` - Creates a CryptoKeyVersion in a CryptoKey. */
  createCryptoKeyVersion(parent: string, body: CryptoKeyVersion, query?: CommonQueryParams): Promise<CryptoKeyVersion> {
    return this.request<CryptoKeyVersion>("POST", "/v1/{parent}/cryptoKeyVersions", {
      pathParams: { parent },
      body,
      query,
    });
  }

  /** `POST /v1/{parent}/cryptoKeyVersions:import` - Imports wrapped key material. */
  importCryptoKeyVersion(
    parent: string,
    body: ImportCryptoKeyVersionRequest,
    query?: CommonQueryParams
  ): Promise<CryptoKeyVersion> {
    return this.request<CryptoKeyVersion>("POST", "/v1/{parent}/cryptoKeyVersions:import", {
      pathParams: { parent },
      body,
      query,
    });
  }

  /** `GET /v1/{name}/publicKey` - Returns the public key of a CryptoKeyVersion. */
  getPublicKey(name: string, query?: CommonQueryParams): Promise<PublicKey> {
    return this.request<PublicKey>("GET", "/v1/{name}/publicKey", { pathParams: { name }, query });
  }

  /** `POST /v1/{name}:destroy` - Schedules a CryptoKeyVersion for destruction. */
  destroyCryptoKeyVersion(
    name: string,
    body?: DestroyCryptoKeyVersionRequest,
    query?: CommonQueryParams
  ): Promise<CryptoKeyVersion> {
    return this.request<CryptoKeyVersion>("POST", "/v1/{name}:destroy", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:restore` - Restores a CryptoKeyVersion in DESTROY_SCHEDULED state. */
  restoreCryptoKeyVersion(
    name: string,
    body?: RestoreCryptoKeyVersionRequest,
    query?: CommonQueryParams
  ): Promise<CryptoKeyVersion> {
    return this.request<CryptoKeyVersion>("POST", "/v1/{name}:restore", { pathParams: { name }, body, query });
  }

  // ---- crypto keys --------------------------------------------------------

  /** `GET /v1/{parent}/cryptoKeys` - Lists CryptoKeys of a KeyRing. */
  listCryptoKeys(parent: string, query?: ListCryptoKeysQuery): Promise<ListCryptoKeysResponse> {
    return this.request<ListCryptoKeysResponse>("GET", "/v1/{parent}/cryptoKeys", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/cryptoKeys` - Creates a CryptoKey within a KeyRing. */
  createCryptoKey(parent: string, body: CryptoKey, query?: CreateCryptoKeyQuery): Promise<CryptoKey> {
    return this.request<CryptoKey>("POST", "/v1/{parent}/cryptoKeys", { pathParams: { parent }, body, query });
  }

  /** `POST /v1/{name}:updatePrimaryVersion` - Updates the version used by encrypt. */
  updateCryptoKeyPrimaryVersion(
    name: string,
    body: UpdateCryptoKeyPrimaryVersionRequest,
    query?: CommonQueryParams
  ): Promise<CryptoKey> {
    return this.request<CryptoKey>("POST", "/v1/{name}:updatePrimaryVersion", { pathParams: { name }, body, query });
  }

  // ---- cryptographic operations -------------------------------------------

  /** `POST /v1/{name}:encrypt` - Encrypts data with a symmetric key. */
  encrypt(name: string, body: EncryptRequest, query?: CommonQueryParams): Promise<EncryptResponse> {
    return this.request<EncryptResponse>("POST", "/v1/{name}:encrypt", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:decrypt` - Decrypts data protected by encrypt. */
  decrypt(name: string, body: DecryptRequest, query?: CommonQueryParams): Promise<DecryptResponse> {
    return this.request<DecryptResponse>("POST", "/v1/{name}:decrypt", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:asymmetricSign` - Signs data with an asymmetric key. */
  asymmetricSign(name: string, body: AsymmetricSignRequest, query?: CommonQueryParams): Promise<AsymmetricSignResponse> {
    return this.request<AsymmetricSignResponse>("POST", "/v1/{name}:asymmetricSign", {
      pathParams: { name },
      body,
      query,
    });
  }

  /** `POST /v1/{name}:asymmetricDecrypt` - Decrypts data with an asymmetric key. */
  asymmetricDecrypt(
    name: string,
    body: AsymmetricDecryptRequest,
    query?: CommonQueryParams
  ): Promise<AsymmetricDecryptResponse> {
    return this.request<AsymmetricDecryptResponse>("POST", "/v1/{name}:asymmetricDecrypt", {
      pathParams: { name },
      body,
      query,
    });
  }

  /** `POST /v1/{name}:macSign` - Signs data with a MAC key. */
  macSign(name: string, body: MacSignRequest, query?: CommonQueryParams): Promise<MacSignResponse> {
    return this.request<MacSignResponse>("POST", "/v1/{name}:macSign", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:macVerify` - Verifies a MAC tag. */
  macVerify(name: string, body: MacVerifyRequest, query?: CommonQueryParams): Promise<MacVerifyResponse> {
    return this.request<MacVerifyResponse>("POST", "/v1/{name}:macVerify", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:rawEncrypt` - Encrypts data with raw primitives. */
  rawEncrypt(name: string, body: RawEncryptRequest, query?: CommonQueryParams): Promise<RawEncryptResponse> {
    return this.request<RawEncryptResponse>("POST", "/v1/{name}:rawEncrypt", { pathParams: { name }, body, query });
  }

  /** `POST /v1/{name}:rawDecrypt` - Decrypts data with raw primitives. */
  rawDecrypt(name: string, body: RawDecryptRequest, query?: CommonQueryParams): Promise<RawDecryptResponse> {
    return this.request<RawDecryptResponse>("POST", "/v1/{name}:rawDecrypt", { pathParams: { name }, body, query });
  }

  // ---- key rings ----------------------------------------------------------

  /** `GET /v1/{parent}/keyRings` - Lists KeyRings of a location. */
  listKeyRings(parent: string, query?: ListKeyRingsQuery): Promise<ListKeyRingsResponse> {
    return this.request<ListKeyRingsResponse>("GET", "/v1/{parent}/keyRings", { pathParams: { parent }, query });
  }

  /** `POST /v1/{parent}/keyRings` - Creates a KeyRing in a location. */
  createKeyRing(parent: string, body: KeyRing, query?: CreateKeyRingQuery): Promise<KeyRing> {
    return this.request<KeyRing>("POST", "/v1/{parent}/keyRings", { pathParams: { parent }, body, query });
  }

  // ---- EKM ----------------------------------------------------------------

  /** `GET /v1/{parent}/ekmConnections` - Lists EkmConnections. */
  listEkmConnections(parent: string, query?: ListEkmConnectionsQuery): Promise<ListEkmConnectionsResponse> {
    return this.request<ListEkmConnectionsResponse>("GET", "/v1/{parent}/ekmConnections", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/ekmConnections` - Creates an EkmConnection. */
  createEkmConnection(parent: string, body: EkmConnection, query?: CreateEkmConnectionQuery): Promise<EkmConnection> {
    return this.request<EkmConnection>("POST", "/v1/{parent}/ekmConnections", { pathParams: { parent }, body, query });
  }

  /** `GET /v1/{name}:verifyConnectivity` - Verifies an EkmConnection can reach its EKM. */
  verifyEkmConnectivity(name: string, query?: CommonQueryParams): Promise<VerifyConnectivityResponse> {
    return this.request<VerifyConnectivityResponse>("GET", "/v1/{name}:verifyConnectivity", {
      pathParams: { name },
      query,
    });
  }

  // ---- locations ----------------------------------------------------------

  /** `GET /v1/{name}/locations` - Lists supported locations for this service. */
  listLocations(name: string, query?: ListLocationsQuery): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", { pathParams: { name }, query });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `GET /v1/{resource}:getIamPolicy` - Gets the IAM policy of a resource. */
  getIamPolicy(resource: string, query?: GetIamPolicyQuery): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", { pathParams: { resource }, query });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Replaces the IAM policy of a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, query?: CommonQueryParams): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", { pathParams: { resource }, body, query });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns the caller's permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    query?: CommonQueryParams
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      body,
      query,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1/{location}:generateRandomBytes", operationId: "cloudkms.projects.locations.generateRandomBytes" },
  { method: "GET", path: "/v1/{name}", operationId: "cloudkms.projects.locations.keyRings.importJobs.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "cloudkms.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/publicKey", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.getPublicKey" },
  { method: "POST", path: "/v1/{name}:asymmetricDecrypt", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.asymmetricDecrypt" },
  { method: "POST", path: "/v1/{name}:asymmetricSign", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.asymmetricSign" },
  { method: "POST", path: "/v1/{name}:decrypt", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.decrypt" },
  { method: "POST", path: "/v1/{name}:destroy", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.destroy" },
  { method: "POST", path: "/v1/{name}:encrypt", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.encrypt" },
  { method: "POST", path: "/v1/{name}:macSign", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.macSign" },
  { method: "POST", path: "/v1/{name}:macVerify", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.macVerify" },
  { method: "POST", path: "/v1/{name}:rawDecrypt", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.rawDecrypt" },
  { method: "POST", path: "/v1/{name}:rawEncrypt", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.rawEncrypt" },
  { method: "POST", path: "/v1/{name}:restore", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.restore" },
  { method: "POST", path: "/v1/{name}:updatePrimaryVersion", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.updatePrimaryVersion" },
  { method: "GET", path: "/v1/{name}:verifyConnectivity", operationId: "cloudkms.projects.locations.ekmConnections.verifyConnectivity" },
  { method: "GET", path: "/v1/{parent}/cryptoKeyVersions", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.list" },
  { method: "POST", path: "/v1/{parent}/cryptoKeyVersions", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.create" },
  { method: "POST", path: "/v1/{parent}/cryptoKeyVersions:import", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.cryptoKeyVersions.import" },
  { method: "GET", path: "/v1/{parent}/cryptoKeys", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.list" },
  { method: "POST", path: "/v1/{parent}/cryptoKeys", operationId: "cloudkms.projects.locations.keyRings.cryptoKeys.create" },
  { method: "GET", path: "/v1/{parent}/ekmConnections", operationId: "cloudkms.projects.locations.ekmConnections.list" },
  { method: "POST", path: "/v1/{parent}/ekmConnections", operationId: "cloudkms.projects.locations.ekmConnections.create" },
  { method: "GET", path: "/v1/{parent}/importJobs", operationId: "cloudkms.projects.locations.keyRings.importJobs.list" },
  { method: "POST", path: "/v1/{parent}/importJobs", operationId: "cloudkms.projects.locations.keyRings.importJobs.create" },
  { method: "GET", path: "/v1/{parent}/keyRings", operationId: "cloudkms.projects.locations.keyRings.list" },
  { method: "POST", path: "/v1/{parent}/keyRings", operationId: "cloudkms.projects.locations.keyRings.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "cloudkms.projects.locations.keyRings.importJobs.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "cloudkms.projects.locations.keyRings.importJobs.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "cloudkms.projects.locations.keyRings.importJobs.testIamPermissions" },
];
