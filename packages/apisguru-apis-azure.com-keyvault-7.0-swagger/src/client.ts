/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault 7.0 data-plane API
 * (`apisguru-apis-azure.com-keyvault-7.0-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the `(METHOD, path)` operations defined in the Key Vault OpenAPI document. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/certificates", operationId: "GetCertificates" },
  { method: "DELETE", path: "/certificates/contacts", operationId: "DeleteCertificateContacts" },
  { method: "GET", path: "/certificates/contacts", operationId: "GetCertificateContacts" },
  { method: "PUT", path: "/certificates/contacts", operationId: "SetCertificateContacts" },
  { method: "GET", path: "/certificates/issuers", operationId: "GetCertificateIssuers" },
  { method: "DELETE", path: "/certificates/issuers/{issuer-name}", operationId: "DeleteCertificateIssuer" },
  { method: "GET", path: "/certificates/issuers/{issuer-name}", operationId: "GetCertificateIssuer" },
  { method: "PATCH", path: "/certificates/issuers/{issuer-name}", operationId: "UpdateCertificateIssuer" },
  { method: "PUT", path: "/certificates/issuers/{issuer-name}", operationId: "SetCertificateIssuer" },
  { method: "POST", path: "/certificates/restore", operationId: "RestoreCertificate" },
  { method: "DELETE", path: "/certificates/{certificate-name}", operationId: "DeleteCertificate" },
  { method: "POST", path: "/certificates/{certificate-name}/backup", operationId: "BackupCertificate" },
  { method: "POST", path: "/certificates/{certificate-name}/create", operationId: "CreateCertificate" },
  { method: "POST", path: "/certificates/{certificate-name}/import", operationId: "ImportCertificate" },
  { method: "DELETE", path: "/certificates/{certificate-name}/pending", operationId: "DeleteCertificateOperation" },
  { method: "GET", path: "/certificates/{certificate-name}/pending", operationId: "GetCertificateOperation" },
  { method: "PATCH", path: "/certificates/{certificate-name}/pending", operationId: "UpdateCertificateOperation" },
  { method: "POST", path: "/certificates/{certificate-name}/pending/merge", operationId: "MergeCertificate" },
  { method: "GET", path: "/certificates/{certificate-name}/policy", operationId: "GetCertificatePolicy" },
  { method: "PATCH", path: "/certificates/{certificate-name}/policy", operationId: "UpdateCertificatePolicy" },
  { method: "GET", path: "/certificates/{certificate-name}/versions", operationId: "GetCertificateVersions" },
  { method: "GET", path: "/certificates/{certificate-name}/{certificate-version}", operationId: "GetCertificate" },
  { method: "PATCH", path: "/certificates/{certificate-name}/{certificate-version}", operationId: "UpdateCertificate" },
  { method: "GET", path: "/deletedcertificates", operationId: "GetDeletedCertificates" },
  { method: "DELETE", path: "/deletedcertificates/{certificate-name}", operationId: "PurgeDeletedCertificate" },
  { method: "GET", path: "/deletedcertificates/{certificate-name}", operationId: "GetDeletedCertificate" },
  {
    method: "POST",
    path: "/deletedcertificates/{certificate-name}/recover",
    operationId: "RecoverDeletedCertificate",
  },
  { method: "GET", path: "/deletedkeys", operationId: "GetDeletedKeys" },
  { method: "DELETE", path: "/deletedkeys/{key-name}", operationId: "PurgeDeletedKey" },
  { method: "GET", path: "/deletedkeys/{key-name}", operationId: "GetDeletedKey" },
  { method: "POST", path: "/deletedkeys/{key-name}/recover", operationId: "RecoverDeletedKey" },
  { method: "GET", path: "/deletedsecrets", operationId: "GetDeletedSecrets" },
  { method: "DELETE", path: "/deletedsecrets/{secret-name}", operationId: "PurgeDeletedSecret" },
  { method: "GET", path: "/deletedsecrets/{secret-name}", operationId: "GetDeletedSecret" },
  { method: "POST", path: "/deletedsecrets/{secret-name}/recover", operationId: "RecoverDeletedSecret" },
  { method: "GET", path: "/deletedstorage", operationId: "GetDeletedStorageAccounts" },
  { method: "DELETE", path: "/deletedstorage/{storage-account-name}", operationId: "PurgeDeletedStorageAccount" },
  { method: "GET", path: "/deletedstorage/{storage-account-name}", operationId: "GetDeletedStorageAccount" },
  {
    method: "POST",
    path: "/deletedstorage/{storage-account-name}/recover",
    operationId: "RecoverDeletedStorageAccount",
  },
  { method: "GET", path: "/deletedstorage/{storage-account-name}/sas", operationId: "GetDeletedSasDefinitions" },
  {
    method: "GET",
    path: "/deletedstorage/{storage-account-name}/sas/{sas-definition-name}",
    operationId: "GetDeletedSasDefinition",
  },
  {
    method: "POST",
    path: "/deletedstorage/{storage-account-name}/sas/{sas-definition-name}/recover",
    operationId: "RecoverDeletedSasDefinition",
  },
  { method: "GET", path: "/keys", operationId: "GetKeys" },
  { method: "POST", path: "/keys/restore", operationId: "RestoreKey" },
  { method: "DELETE", path: "/keys/{key-name}", operationId: "DeleteKey" },
  { method: "PUT", path: "/keys/{key-name}", operationId: "ImportKey" },
  { method: "POST", path: "/keys/{key-name}/backup", operationId: "BackupKey" },
  { method: "POST", path: "/keys/{key-name}/create", operationId: "CreateKey" },
  { method: "GET", path: "/keys/{key-name}/versions", operationId: "GetKeyVersions" },
  { method: "GET", path: "/keys/{key-name}/{key-version}", operationId: "GetKey" },
  { method: "PATCH", path: "/keys/{key-name}/{key-version}", operationId: "UpdateKey" },
  { method: "POST", path: "/keys/{key-name}/{key-version}/decrypt", operationId: "decrypt" },
  { method: "POST", path: "/keys/{key-name}/{key-version}/encrypt", operationId: "encrypt" },
  { method: "POST", path: "/keys/{key-name}/{key-version}/sign", operationId: "sign" },
  { method: "POST", path: "/keys/{key-name}/{key-version}/unwrapkey", operationId: "unwrapKey" },
  { method: "POST", path: "/keys/{key-name}/{key-version}/verify", operationId: "verify" },
  { method: "POST", path: "/keys/{key-name}/{key-version}/wrapkey", operationId: "wrapKey" },
  { method: "GET", path: "/secrets", operationId: "GetSecrets" },
  { method: "POST", path: "/secrets/restore", operationId: "RestoreSecret" },
  { method: "DELETE", path: "/secrets/{secret-name}", operationId: "DeleteSecret" },
  { method: "PUT", path: "/secrets/{secret-name}", operationId: "SetSecret" },
  { method: "POST", path: "/secrets/{secret-name}/backup", operationId: "BackupSecret" },
  { method: "GET", path: "/secrets/{secret-name}/versions", operationId: "GetSecretVersions" },
  { method: "GET", path: "/secrets/{secret-name}/{secret-version}", operationId: "GetSecret" },
  { method: "PATCH", path: "/secrets/{secret-name}/{secret-version}", operationId: "UpdateSecret" },
  { method: "GET", path: "/storage", operationId: "GetStorageAccounts" },
  { method: "POST", path: "/storage/restore", operationId: "RestoreStorageAccount" },
  { method: "DELETE", path: "/storage/{storage-account-name}", operationId: "DeleteStorageAccount" },
  { method: "GET", path: "/storage/{storage-account-name}", operationId: "GetStorageAccount" },
  { method: "PATCH", path: "/storage/{storage-account-name}", operationId: "UpdateStorageAccount" },
  { method: "PUT", path: "/storage/{storage-account-name}", operationId: "SetStorageAccount" },
  { method: "POST", path: "/storage/{storage-account-name}/backup", operationId: "BackupStorageAccount" },
  { method: "POST", path: "/storage/{storage-account-name}/regeneratekey", operationId: "RegenerateStorageAccountKey" },
  { method: "GET", path: "/storage/{storage-account-name}/sas", operationId: "GetSasDefinitions" },
  { method: "DELETE", path: "/storage/{storage-account-name}/sas/{sas-definition-name}", operationId: "DeleteSasDefinition" },
  { method: "GET", path: "/storage/{storage-account-name}/sas/{sas-definition-name}", operationId: "GetSasDefinition" },
  {
    method: "PATCH",
    path: "/storage/{storage-account-name}/sas/{sas-definition-name}",
    operationId: "UpdateSasDefinition",
  },
  { method: "PUT", path: "/storage/{storage-account-name}/sas/{sas-definition-name}", operationId: "SetSasDefinition" },
] as const satisfies readonly EndpointSpec[];

/** Union of every operation id covered by {@link SDK_ENDPOINTS}. */
export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map<string, EndpointSpec>(
  SDK_ENDPOINTS.map((entry): [string, EndpointSpec] => [entry.operationId, entry])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by the Key Vault service. */
export type JsonObject = Record<string, unknown>;

/** Application specific metadata in the form of key-value pairs. */
export type Tags = Record<string, string>;

/** The object attributes managed by the Key Vault service. */
export interface Attributes {
  readonly created?: number;
  readonly enabled?: boolean;
  readonly exp?: number;
  readonly nbf?: number;
  readonly updated?: number;
  readonly recoveryLevel?: string;
}

/** Asymmetric or symmetric key material in JSON Web Key form. */
export interface JsonWebKey {
  readonly kid?: string;
  readonly kty?: string;
  readonly key_ops?: readonly string[];
  readonly n?: string;
  readonly e?: string;
  readonly crv?: string;
  readonly x?: string;
  readonly y?: string;
  readonly k?: string;
}

/** A KeyBundle consisting of a WebKey plus its attributes. */
export interface KeyBundle extends JsonObject {
  readonly key?: JsonWebKey;
  readonly attributes?: Attributes;
  readonly tags?: Tags;
  readonly managed?: boolean;
}

/** A SecretBundle consisting of a secret value plus its attributes. */
export interface SecretBundle extends JsonObject {
  readonly value?: string;
  readonly id?: string;
  readonly contentType?: string;
  readonly attributes?: Attributes;
  readonly tags?: Tags;
}

/** A certificate bundle consists of a certificate (X509) plus its attributes. */
export interface CertificateBundle extends JsonObject {
  readonly id?: string;
  readonly kid?: string;
  readonly sid?: string;
  readonly x5t?: string;
  readonly cer?: string;
  readonly contentType?: string;
  readonly attributes?: Attributes;
  readonly tags?: Tags;
}

/** A storage account bundle plus its attributes. */
export interface StorageBundle extends JsonObject {
  readonly id?: string;
  readonly resourceId?: string;
  readonly activeKeyName?: string;
  readonly autoRegenerateKey?: boolean;
  readonly regenerationPeriod?: string;
  readonly attributes?: Attributes;
  readonly tags?: Tags;
}

/** A SAS definition bundle. */
export interface SasDefinitionBundle extends JsonObject {
  readonly id?: string;
  readonly sid?: string;
  readonly templateUri?: string;
  readonly sasType?: string;
  readonly validityPeriod?: string;
  readonly attributes?: Attributes;
  readonly tags?: Tags;
}

/** A page of results, optionally linked to the next page. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Parameters shared by the cryptographic key operations. */
export interface KeyOperationsParameters {
  readonly alg: string;
  readonly value: string;
}

/** The key operation result. */
export interface KeyOperationResult extends JsonObject {
  readonly kid?: string;
  readonly value?: string;
}

/** The key verify parameters. */
export interface KeyVerifyParameters {
  readonly alg: string;
  readonly digest: string;
  readonly value: string;
}

/** The key verify result. */
export interface KeyVerifyResult extends JsonObject {
  readonly value?: boolean;
}

/** Constructor options for {@link KeyVaultClient}. */
export interface ClientOptions {
  /** Vault base URL, for example `https://myvault.vault.azure.net`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `7.0`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by {@link KeyVaultClient.request}. */
export interface RequestOptions {
  /** Values for the `{placeholder}` segments of the endpoint path. */
  path?: Record<string, string | number>;
  /** Query string parameters (merged with `api-version`). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Extra request headers. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "7.0";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 100;
const MAX_RETRY_DELAY_MS = 5_000;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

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

function errorCode(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }
  const envelope = (body as JsonObject)["error"];
  if (typeof envelope !== "object" || envelope === null) {
    return undefined;
  }
  const code = (envelope as JsonObject)["code"];
  return typeof code === "string" ? code : undefined;
}

function errorMessage(status: number, body: unknown, method: string, path: string): string {
  const code = errorCode(body);
  let detail: string | undefined;
  if (typeof body === "object" && body !== null) {
    const envelope = (body as JsonObject)["error"];
    if (typeof envelope === "object" && envelope !== null) {
      const message = (envelope as JsonObject)["message"];
      detail = typeof message === "string" ? message : undefined;
    }
  }
  if (code !== undefined && detail !== undefined) {
    return `${status} ${code}: ${detail}`;
  }
  if (detail !== undefined) {
    return `${status}: ${detail}`;
  }
  return `HTTP ${status} for ${method} ${path}`;
}

function retryDelay(response: Response | undefined, attempt: number, baseDelayMs: number): number {
  const header = response?.headers.get("Retry-After") ?? "0";
  const retryAfter = Number(header);
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
  }
  return Math.min(baseDelayMs * attempt, MAX_RETRY_DELAY_MS);
}

function fillPath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Azure Key Vault 7.0 data plane.
 *
 * @example
 * const client = new KeyVaultClient({ baseUrl: "https://myvault.vault.azure.net", token });
 * const secret = await client.getSecret("my-secret", "version-id");
 */
export class KeyVaultClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const prefix = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${prefix}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke one OpenAPI operation by id and return its decoded JSON payload. */
  async request<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = ENDPOINT_INDEX.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = fillPath(endpoint.path, options.path);
    const data = await this.send(endpoint.method, path, options);
    return data as T;
  }

  /** Invoke an arbitrary `(method, path)` pair, used for paging links. */
  async requestRaw<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const data = await this.send(method, path, options);
    return data as T;
  }

  /** `GET /certificates` - list certificates in the vault. */
  getCertificates(query: Record<string, QueryValue> = {}): Promise<ListResult<CertificateBundle>> {
    return this.request("GetCertificates", { query });
  }

  /** `GET /certificates/{certificate-name}/{certificate-version}` - read one certificate. */
  getCertificate(name: string, version: string, options: RequestOptions = {}): Promise<CertificateBundle> {
    return this.request("GetCertificate", {
      ...options,
      path: { "certificate-name": name, "certificate-version": version },
    });
  }

  /** `DELETE /certificates/{certificate-name}` - delete every version of a certificate. */
  deleteCertificate(name: string, options: RequestOptions = {}): Promise<CertificateBundle> {
    return this.request("DeleteCertificate", { ...options, path: { "certificate-name": name } });
  }

  /** `GET /keys` - list keys in the vault. */
  getKeys(query: Record<string, QueryValue> = {}): Promise<ListResult<KeyBundle>> {
    return this.request("GetKeys", { query });
  }

  /** `GET /keys/{key-name}/{key-version}` - read one key. */
  getKey(name: string, version: string, options: RequestOptions = {}): Promise<KeyBundle> {
    return this.request("GetKey", { ...options, path: { "key-name": name, "key-version": version } });
  }

  /** `POST /keys/{key-name}/{key-version}/encrypt` - encrypt a block of bytes. */
  encrypt(name: string, version: string, params: KeyOperationsParameters): Promise<KeyOperationResult> {
    return this.request("encrypt", { path: { "key-name": name, "key-version": version }, body: params });
  }

  /** `POST /keys/{key-name}/{key-version}/decrypt` - decrypt a block of ciphertext. */
  decrypt(name: string, version: string, params: KeyOperationsParameters): Promise<KeyOperationResult> {
    return this.request("decrypt", { path: { "key-name": name, "key-version": version }, body: params });
  }

  /** `POST /keys/{key-name}/{key-version}/sign` - create a signature from a digest. */
  sign(name: string, version: string, params: KeyOperationsParameters): Promise<KeyOperationResult> {
    return this.request("sign", { path: { "key-name": name, "key-version": version }, body: params });
  }

  /** `POST /keys/{key-name}/{key-version}/verify` - verify a signature. */
  verify(name: string, version: string, params: KeyVerifyParameters): Promise<KeyVerifyResult> {
    return this.request("verify", { path: { "key-name": name, "key-version": version }, body: params });
  }

  /** `POST /keys/{key-name}/{key-version}/wrapkey` - wrap a symmetric key. */
  wrapKey(name: string, version: string, params: KeyOperationsParameters): Promise<KeyOperationResult> {
    return this.request("wrapKey", { path: { "key-name": name, "key-version": version }, body: params });
  }

  /** `POST /keys/{key-name}/{key-version}/unwrapkey` - unwrap a symmetric key. */
  unwrapKey(name: string, version: string, params: KeyOperationsParameters): Promise<KeyOperationResult> {
    return this.request("unwrapKey", { path: { "key-name": name, "key-version": version }, body: params });
  }

  /** `GET /secrets` - list secrets in the vault. */
  getSecrets(query: Record<string, QueryValue> = {}): Promise<ListResult<SecretBundle>> {
    return this.request("GetSecrets", { query });
  }

  /** `GET /secrets/{secret-name}/{secret-version}` - read one secret. */
  getSecret(name: string, version: string, options: RequestOptions = {}): Promise<SecretBundle> {
    return this.request("GetSecret", {
      ...options,
      path: { "secret-name": name, "secret-version": version },
    });
  }

  /** `PUT /secrets/{secret-name}` - add a secret or a new version of it. */
  setSecret(name: string, params: JsonObject, options: RequestOptions = {}): Promise<SecretBundle> {
    return this.request("SetSecret", { ...options, path: { "secret-name": name }, body: params });
  }

  /** `DELETE /secrets/{secret-name}` - delete a secret. */
  deleteSecret(name: string, options: RequestOptions = {}): Promise<SecretBundle> {
    return this.request("DeleteSecret", { ...options, path: { "secret-name": name } });
  }

  /** `GET /storage` - list storage accounts managed by the vault. */
  getStorageAccounts(query: Record<string, QueryValue> = {}): Promise<ListResult<StorageBundle>> {
    return this.request("GetStorageAccounts", { query });
  }

  /** `GET /storage/{storage-account-name}` - read one storage account. */
  getStorageAccount(name: string, options: RequestOptions = {}): Promise<StorageBundle> {
    return this.request("GetStorageAccount", { ...options, path: { "storage-account-name": name } });
  }

  /** `PUT /storage/{storage-account-name}` - create or update a storage account. */
  setStorageAccount(name: string, params: JsonObject, options: RequestOptions = {}): Promise<StorageBundle> {
    return this.request("SetStorageAccount", { ...options, path: { "storage-account-name": name }, body: params });
  }

  /** `DELETE /storage/{storage-account-name}` - delete a storage account. */
  deleteStorageAccount(name: string, options: RequestOptions = {}): Promise<StorageBundle> {
    return this.request("DeleteStorageAccount", { ...options, path: { "storage-account-name": name } });
  }

  /** `GET /deletedcertificates/{certificate-name}` - read a soft-deleted certificate. */
  getDeletedCertificate(name: string, options: RequestOptions = {}): Promise<CertificateBundle> {
    return this.request("GetDeletedCertificate", { ...options, path: { "certificate-name": name } });
  }

  /** `POST /deletedcertificates/{certificate-name}/recover` - recover a deleted certificate. */
  recoverDeletedCertificate(name: string, options: RequestOptions = {}): Promise<CertificateBundle> {
    return this.request("RecoverDeletedCertificate", { ...options, path: { "certificate-name": name } });
  }

  /** `GET /deletedkeys` - list soft-deleted keys. */
  getDeletedKeys(query: Record<string, QueryValue> = {}): Promise<ListResult<KeyBundle>> {
    return this.request("GetDeletedKeys", { query });
  }

  /** `GET /deletedsecrets` - list soft-deleted secrets. */
  getDeletedSecrets(query: Record<string, QueryValue> = {}): Promise<ListResult<SecretBundle>> {
    return this.request("GetDeletedSecrets", { query });
  }

  /** Follow `nextLink` pages starting from a first result and collect every item. */
  async collectAll<T>(
    first: ListResult<T>,
    method = "GET",
    options: RequestOptions = {}
  ): Promise<readonly T[]> {
    const collected: T[] = [];
    let page: ListResult<T> | undefined = first;
    for (let guard = 0; guard < 1000 && page; guard += 1) {
      for (const item of page.value ?? []) {
        collected.push(item);
      }
      const next: string | undefined = page.nextLink;
      if (next === undefined || next.length === 0) {
        return collected;
      }
      const target: URL = new URL(next, this.baseUrl);
      if (target.origin !== new URL(this.baseUrl).origin) {
        throw new Error("nextLink origin mismatch (SSRF blocked)");
      }
      page = await this.requestRaw<ListResult<T>>(method, `${target.pathname}${target.search}`, {
        signal: options.signal,
      });
    }
    return collected;
  }

  private async send(method: string, path: string, options: RequestOptions): Promise<unknown> {
    const url = this.buildUrl(path, options.query ?? {});
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let response: Response | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const data = parseBody(text, response.ok);
        if (response.ok) {
          return data;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          errorMessage(response.status, data, method, path),
          response.status,
          data,
          errorCode(data)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new KeyVaultClient(options)`. */
export function createClient(options: ClientOptions = {}): KeyVaultClient {
  return new KeyVaultClient(options);
}
