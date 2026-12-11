/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault API
 * (`apisguru-apis-azure.com-keyvault-7.0-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Hardened against origin-override/SSRF, path traversal, prototype pollution,
 * CRLF header injection and concurrent OAuth refresh races.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Compact route table: one `"<METHOD> <path> <operationId>"` entry per
 * operation. Every path template lives here exactly once; the endpoint
 * manifest and the typed client methods are both derived from it.
 */
const ROUTES: readonly string[] = [
  "GET /certificates GetCertificates",
  "DELETE /certificates/contacts DeleteCertificateContacts",
  "GET /certificates/contacts GetCertificateContacts",
  "PUT /certificates/contacts SetCertificateContacts",
  "GET /certificates/issuers GetCertificateIssuers",
  "DELETE /certificates/issuers/{issuer-name} DeleteCertificateIssuer",
  "GET /certificates/issuers/{issuer-name} GetCertificateIssuer",
  "PATCH /certificates/issuers/{issuer-name} UpdateCertificateIssuer",
  "PUT /certificates/issuers/{issuer-name} SetCertificateIssuer",
  "POST /certificates/restore RestoreCertificate",
  "DELETE /certificates/{certificate-name} DeleteCertificate",
  "POST /certificates/{certificate-name}/backup BackupCertificate",
  "POST /certificates/{certificate-name}/create CreateCertificate",
  "POST /certificates/{certificate-name}/import ImportCertificate",
  "DELETE /certificates/{certificate-name}/pending DeleteCertificateOperation",
  "GET /certificates/{certificate-name}/pending GetCertificateOperation",
  "PATCH /certificates/{certificate-name}/pending UpdateCertificateOperation",
  "POST /certificates/{certificate-name}/pending/merge MergeCertificate",
  "GET /certificates/{certificate-name}/policy GetCertificatePolicy",
  "PATCH /certificates/{certificate-name}/policy UpdateCertificatePolicy",
  "GET /certificates/{certificate-name}/versions GetCertificateVersions",
  "GET /certificates/{certificate-name}/{certificate-version} GetCertificate",
  "PATCH /certificates/{certificate-name}/{certificate-version} UpdateCertificate",
  "GET /deletedcertificates GetDeletedCertificates",
  "DELETE /deletedcertificates/{certificate-name} PurgeDeletedCertificate",
  "GET /deletedcertificates/{certificate-name} GetDeletedCertificate",
  "POST /deletedcertificates/{certificate-name}/recover RecoverDeletedCertificate",
  "GET /deletedkeys GetDeletedKeys",
  "DELETE /deletedkeys/{key-name} PurgeDeletedKey",
  "GET /deletedkeys/{key-name} GetDeletedKey",
  "POST /deletedkeys/{key-name}/recover RecoverDeletedKey",
  "GET /deletedsecrets GetDeletedSecrets",
  "DELETE /deletedsecrets/{secret-name} PurgeDeletedSecret",
  "GET /deletedsecrets/{secret-name} GetDeletedSecret",
  "POST /deletedsecrets/{secret-name}/recover RecoverDeletedSecret",
  "GET /deletedstorage GetDeletedStorageAccounts",
  "DELETE /deletedstorage/{storage-account-name} PurgeDeletedStorageAccount",
  "GET /deletedstorage/{storage-account-name} GetDeletedStorageAccount",
  "POST /deletedstorage/{storage-account-name}/recover RecoverDeletedStorageAccount",
  "GET /deletedstorage/{storage-account-name}/sas GetDeletedSasDefinitions",
  "GET /deletedstorage/{storage-account-name}/sas/{sas-definition-name} GetDeletedSasDefinition",
  "POST /deletedstorage/{storage-account-name}/sas/{sas-definition-name}/recover RecoverDeletedSasDefinition",
  "GET /keys GetKeys",
  "POST /keys/restore RestoreKey",
  "DELETE /keys/{key-name} DeleteKey",
  "PUT /keys/{key-name} ImportKey",
  "POST /keys/{key-name}/backup BackupKey",
  "POST /keys/{key-name}/create CreateKey",
  "GET /keys/{key-name}/versions GetKeyVersions",
  "GET /keys/{key-name}/{key-version} GetKey",
  "PATCH /keys/{key-name}/{key-version} UpdateKey",
  "POST /keys/{key-name}/{key-version}/decrypt decrypt",
  "POST /keys/{key-name}/{key-version}/encrypt encrypt",
  "POST /keys/{key-name}/{key-version}/sign sign",
  "POST /keys/{key-name}/{key-version}/unwrapkey unwrapKey",
  "POST /keys/{key-name}/{key-version}/verify verify",
  "POST /keys/{key-name}/{key-version}/wrapkey wrapKey",
  "GET /secrets GetSecrets",
  "POST /secrets/restore RestoreSecret",
  "DELETE /secrets/{secret-name} DeleteSecret",
  "PUT /secrets/{secret-name} SetSecret",
  "POST /secrets/{secret-name}/backup BackupSecret",
  "GET /secrets/{secret-name}/versions GetSecretVersions",
  "GET /secrets/{secret-name}/{secret-version} GetSecret",
  "PATCH /secrets/{secret-name}/{secret-version} UpdateSecret",
  "GET /storage GetStorageAccounts",
  "POST /storage/restore RestoreStorageAccount",
  "DELETE /storage/{storage-account-name} DeleteStorageAccount",
  "GET /storage/{storage-account-name} GetStorageAccount",
  "PATCH /storage/{storage-account-name} UpdateStorageAccount",
  "PUT /storage/{storage-account-name} SetStorageAccount",
  "POST /storage/{storage-account-name}/backup BackupStorageAccount",
  "POST /storage/{storage-account-name}/regeneratekey RegenerateStorageAccountKey",
  "GET /storage/{storage-account-name}/sas GetSasDefinitions",
  "DELETE /storage/{storage-account-name}/sas/{sas-definition-name} DeleteSasDefinition",
  "GET /storage/{storage-account-name}/sas/{sas-definition-name} GetSasDefinition",
  "PATCH /storage/{storage-account-name}/sas/{sas-definition-name} UpdateSasDefinition",
  "PUT /storage/{storage-account-name}/sas/{sas-definition-name} SetSasDefinition",
];

/** A parsed route-table entry. */
interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly name: string;
  readonly params: readonly string[];
  readonly hasQuery: boolean;
  readonly hasBody: boolean;
}

const PARSED: readonly Route[] = ROUTES.map((entry) => {
  const [method = "", path = "", operationId = ""] = entry.split(" ");
  const params: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    params.push(match[1] ?? "");
  }
  return {
    method,
    path,
    operationId,
    name: operationId.charAt(0).toLowerCase() + operationId.slice(1),
    params,
    hasQuery: method === "GET",
    hasBody: method !== "GET" && method !== "DELETE",
  };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = PARSED.map((route) => ({
  method: route.method,
  path: route.path,
  operationId: route.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Attributes managed by the Key Vault service. */
export interface Attributes {
  enabled?: boolean;
  created?: number;
  updated?: number;
  exp?: number;
  nbf?: number;
  recoveryLevel?: string;
}

/** Common shape of a Key Vault bundle (key, secret, certificate, storage, SAS). */
export interface VaultObject {
  id?: string;
  kid?: string;
  sid?: string;
  attributes?: Attributes;
  tags?: Record<string, string>;
  managed?: boolean;
  value?: string;
}

/** Paged list envelope used by every list operation. */
export interface ListResult {
  value?: VaultObject[];
  nextLink?: string;
}

/** Backup blob envelope. */
export interface BackupResult {
  value?: string;
}

/** Result of a cryptographic key operation. */
export interface KeyOperationResult {
  kid?: string;
  value?: string;
}

/** Result of a signature verification. */
export interface KeyVerifyResult {
  value?: boolean;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Acquires (and refreshes) the bearer token used for authentication. */
export type TokenProvider = () => string | Promise<string>;

/** Constructor options for {@link KeyVaultClient}. */
export interface ClientOptions {
  /** Vault base URL, e.g. `https://myvault.vault.azure.net`. */
  baseUrl?: string;
  /** `api-version` query parameter (default `7.0-preview`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  token?: string;
  /** Token source; concurrent calls share one in-flight refresh. */
  tokenProvider?: TokenProvider;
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

/** Options accepted by the internal request dispatcher. */
interface OpOptions {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "7.0-preview";
const RETRYABLE = [429, 502, 503, 504];
const DANGEROUS = ["__proto__", "prototype", "constructor"];
const ABORTED_MESSAGE = "The operation was aborted";

/**
 * Reject CR/LF (and NUL) so a hostile value can never inject extra headers or
 * smuggle a second request.
 */
function assertHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Reject path parameters that could escape the endpoint template: raw or
 * percent-encoded traversal, absolute/protocol-relative URLs, backslashes and
 * control characters.
 */
function assertPathSegment(name: string, value: string): string {
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error(`Invalid percent-encoding in path parameter: ${name}`);
  }
  const hostile = /(^|[\/\\])\.\.([\/\\]|$)|\/|\\|%2e|%2f|%5c|:|[\u0000-\u001f\u007f]/i;
  if (hostile.test(value) || hostile.test(decoded) || decoded === "." || decoded === "..") {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Only own, non-symbol, non-polluting keys are iterated. */
function ownEntries<T>(record: Record<string, T> | undefined): [string, T][] {
  if (!record || typeof record !== "object") {
    return [];
  }
  const out: [string, T][] = [];
  for (const key of Object.keys(record)) {
    if (!DANGEROUS.includes(key)) {
      out.push([key, record[key] as T]);
    }
  }
  return out;
}

/**
 * Parse untrusted JSON with a bounded depth/node budget and strip every
 * prototype-polluting key, so a polluted payload never reaches application
 * objects.
 */
function safeJson(text: string): unknown {
  const parsed: unknown = JSON.parse(text, (key, value) => (DANGEROUS.includes(key) ? undefined : value));
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > 100_000 || depth > 64) {
      throw new Error("Response payload exceeds structural limits");
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
    } else if (value && typeof value === "object") {
      for (const pair of ownEntries(value as Record<string, unknown>)) {
        walk(pair[1], depth + 1);
      }
    }
  };
  walk(parsed, 0);
  return parsed;
}

/** Remove bearer credentials from anything surfaced to a caller. */
function redact(text: string, secret: string | undefined): string {
  return secret ? text.split(secret).join("[REDACTED]") : text;
}

/**
 * Backoff that resolves early when the caller aborts, so a cancelled request
 * never keeps a retry timer alive.
 */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const finish = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal?.addEventListener("abort", finish, { once: true });
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return safeJson(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Key Vault API.
 *
 * @example
 * const client = new KeyVaultClient({ baseUrl: "https://myvault.vault.azure.net", token });
 * const keys = await client.getKeys();
 */
export class KeyVaultClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private refreshInFlight: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.cachedToken = options.token;
  }

  /** Resolve the current bearer token, sharing one in-flight refresh. */
  async getToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.token;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (!this.refreshInFlight) {
      this.refreshInFlight = Promise.resolve()
        .then(() => this.tokenProvider as TokenProvider)
        .then((provider) => provider())
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.refreshInFlight = undefined;
        });
    }
    return this.refreshInFlight;
  }

  /** Drop the cached token so the next call refreshes it exactly once. */
  invalidateToken(): void {
    this.cachedToken = undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(template: string, path?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username || baseUrl.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const filled = (template.startsWith("/") ? template : `/${template}`).replace(
      /\{([^}]+)\}/g,
      (_match, name: string) => {
        const value = path?.[name];
        if (value === undefined || value === "") {
          throw new Error(`Missing required path parameter: ${name}`);
        }
        return assertPathSegment(name, value);
      }
    );
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const pair of ownEntries(query)) {
      const value = pair[1];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(pair[0], String(value));
      }
    }
    return url;
  }

  /** Dispatch one operation against the vault. */
  async request<T>(method: string, template: string, opts: OpOptions = {}): Promise<T> {
    const url = this.buildUrl(template, opts.path, opts.query);
    if (opts.signal?.aborted) {
      throw new Error(ABORTED_MESSAGE);
    }
    const token = await this.getToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const pair of ownEntries(this.headers)) {
          headers.set(assertHeaderValue(pair[0]), assertHeaderValue(pair[1]));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${assertHeaderValue(token)}`);
        }
        let payload: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(opts.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), opts.signal);
          if (opts.signal?.aborted) {
            throw new ApiError(
              redact(`HTTP ${response.status} for ${method} ${template}`, token),
              response.status,
              parsed
            );
          }
          continue;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${template}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (opts.signal?.aborted) {
          throw error instanceof Error ? new Error(redact(error.message, token)) : error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), opts.signal);
          if (opts.signal?.aborted) {
            throw error instanceof Error ? new Error(redact(error.message, token)) : error;
          }
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redact(error.message, token));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/**
 * Typed surface of the generated operations (type-only; erased at build time).
 * Path parameters come first, then the optional query object (GET), then the
 * optional JSON body (POST/PUT/PATCH), then per-call options.
 */
export interface KeyVaultClient {
  getCertificates(query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  deleteCertificateContacts(o?: RequestOptions): Promise<VaultObject>;
  getCertificateContacts(o?: RequestOptions): Promise<VaultObject>;
  setCertificateContacts(body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  getCertificateIssuers(query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  deleteCertificateIssuer(issuerName: string, o?: RequestOptions): Promise<VaultObject>;
  getCertificateIssuer(issuerName: string, o?: RequestOptions): Promise<VaultObject>;
  updateCertificateIssuer(issuerName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  setCertificateIssuer(issuerName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  restoreCertificate(body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  deleteCertificate(certificateName: string, o?: RequestOptions): Promise<VaultObject>;
  backupCertificate(certificateName: string, o?: RequestOptions): Promise<BackupResult>;
  createCertificate(certificateName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  importCertificate(certificateName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  deleteCertificateOperation(certificateName: string, o?: RequestOptions): Promise<VaultObject>;
  getCertificateOperation(certificateName: string, o?: RequestOptions): Promise<VaultObject>;
  updateCertificateOperation(certificateName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  mergeCertificate(certificateName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  getCertificatePolicy(certificateName: string, o?: RequestOptions): Promise<VaultObject>;
  updateCertificatePolicy(certificateName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  getCertificateVersions(
    certificateName: string,
    query?: Record<string, QueryValue>,
    o?: RequestOptions
  ): Promise<ListResult>;
  getCertificate(certificateName: string, certificateVersion: string, o?: RequestOptions): Promise<VaultObject>;
  updateCertificate(
    certificateName: string,
    certificateVersion: string,
    body?: unknown,
    o?: RequestOptions
  ): Promise<VaultObject>;
  getDeletedCertificates(query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  purgeDeletedCertificate(certificateName: string, o?: RequestOptions): Promise<void>;
  getDeletedCertificate(certificateName: string, o?: RequestOptions): Promise<VaultObject>;
  recoverDeletedCertificate(certificateName: string, o?: RequestOptions): Promise<VaultObject>;
  getDeletedKeys(query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  purgeDeletedKey(keyName: string, o?: RequestOptions): Promise<void>;
  getDeletedKey(keyName: string, o?: RequestOptions): Promise<VaultObject>;
  recoverDeletedKey(keyName: string, o?: RequestOptions): Promise<VaultObject>;
  getDeletedSecrets(query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  purgeDeletedSecret(secretName: string, o?: RequestOptions): Promise<void>;
  getDeletedSecret(secretName: string, o?: RequestOptions): Promise<VaultObject>;
  recoverDeletedSecret(secretName: string, o?: RequestOptions): Promise<VaultObject>;
  getDeletedStorageAccounts(query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  purgeDeletedStorageAccount(storageAccountName: string, o?: RequestOptions): Promise<void>;
  getDeletedStorageAccount(storageAccountName: string, o?: RequestOptions): Promise<VaultObject>;
  recoverDeletedStorageAccount(storageAccountName: string, o?: RequestOptions): Promise<VaultObject>;
  getDeletedSasDefinitions(
    storageAccountName: string,
    query?: Record<string, QueryValue>,
    o?: RequestOptions
  ): Promise<ListResult>;
  getDeletedSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    o?: RequestOptions
  ): Promise<VaultObject>;
  recoverDeletedSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    o?: RequestOptions
  ): Promise<VaultObject>;
  getKeys(query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  restoreKey(body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  deleteKey(keyName: string, o?: RequestOptions): Promise<VaultObject>;
  importKey(keyName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  backupKey(keyName: string, o?: RequestOptions): Promise<BackupResult>;
  createKey(keyName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  getKeyVersions(keyName: string, query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  getKey(keyName: string, keyVersion: string, o?: RequestOptions): Promise<VaultObject>;
  updateKey(keyName: string, keyVersion: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  decrypt(keyName: string, keyVersion: string, body: unknown, o?: RequestOptions): Promise<KeyOperationResult>;
  encrypt(keyName: string, keyVersion: string, body: unknown, o?: RequestOptions): Promise<KeyOperationResult>;
  sign(keyName: string, keyVersion: string, body: unknown, o?: RequestOptions): Promise<KeyOperationResult>;
  unwrapKey(keyName: string, keyVersion: string, body: unknown, o?: RequestOptions): Promise<KeyOperationResult>;
  verify(keyName: string, keyVersion: string, body: unknown, o?: RequestOptions): Promise<KeyVerifyResult>;
  wrapKey(keyName: string, keyVersion: string, body: unknown, o?: RequestOptions): Promise<KeyOperationResult>;
  getSecrets(query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  restoreSecret(body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  deleteSecret(secretName: string, o?: RequestOptions): Promise<VaultObject>;
  setSecret(secretName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  backupSecret(secretName: string, o?: RequestOptions): Promise<BackupResult>;
  getSecretVersions(
    secretName: string,
    query?: Record<string, QueryValue>,
    o?: RequestOptions
  ): Promise<ListResult>;
  getSecret(secretName: string, secretVersion: string, o?: RequestOptions): Promise<VaultObject>;
  updateSecret(secretName: string, secretVersion: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  getStorageAccounts(query?: Record<string, QueryValue>, o?: RequestOptions): Promise<ListResult>;
  restoreStorageAccount(body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  deleteStorageAccount(storageAccountName: string, o?: RequestOptions): Promise<VaultObject>;
  getStorageAccount(storageAccountName: string, o?: RequestOptions): Promise<VaultObject>;
  updateStorageAccount(storageAccountName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  setStorageAccount(storageAccountName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  backupStorageAccount(storageAccountName: string, o?: RequestOptions): Promise<BackupResult>;
  regenerateStorageAccountKey(storageAccountName: string, body?: unknown, o?: RequestOptions): Promise<VaultObject>;
  getSasDefinitions(
    storageAccountName: string,
    query?: Record<string, QueryValue>,
    o?: RequestOptions
  ): Promise<ListResult>;
  deleteSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    o?: RequestOptions
  ): Promise<VaultObject>;
  getSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    o?: RequestOptions
  ): Promise<VaultObject>;
  updateSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    body?: unknown,
    o?: RequestOptions
  ): Promise<VaultObject>;
  setSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    body?: unknown,
    o?: RequestOptions
  ): Promise<VaultObject>;
}

/** Runtime method shared by every generated operation. */
type Operation = (this: KeyVaultClient, ...args: unknown[]) => Promise<unknown>;

/** Bind one route-table entry to the shared dispatcher. */
function binder(route: Route): Operation {
  return function (this: KeyVaultClient, ...args: unknown[]): Promise<unknown> {
    const path: Record<string, string> = {};
    for (let i = 0; i < route.params.length; i += 1) {
      const value = args[i];
      if (value !== undefined) {
        path[route.params[i] as string] = String(value);
      }
    }
    let index = route.params.length;
    const opts: OpOptions = { path };
    if (route.hasQuery) {
      opts.query = (args[index] as Record<string, QueryValue> | undefined) ?? {};
      index += 1;
    }
    if (route.hasBody) {
      opts.body = args[index];
      index += 1;
    }
    opts.signal = (args[index] as RequestOptions | undefined)?.signal;
    return this.request(route.method, route.path, opts);
  };
}

const proto = KeyVaultClient.prototype as unknown as Record<string, Operation>;
for (const route of PARSED) {
  proto[route.name] = binder(route);
}

/** Convenience factory mirroring `new KeyVaultClient(options)`. */
export function createClient(options: ClientOptions = {}): KeyVaultClient {
  return new KeyVaultClient(options);
}
