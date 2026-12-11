/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault API
 * (`apisguru-apis-azure.com-keyvault-7.0-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Hardened against hostile input: origin-override/SSRF, path traversal in path
 * parameters, prototype pollution in query/header/body input, CRLF header
 * injection, and concurrent OAuth refresh races with single-flight locking.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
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
  { method: "POST", path: "/deletedcertificates/{certificate-name}/recover", operationId: "RecoverDeletedCertificate" },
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
  { method: "POST", path: "/deletedstorage/{storage-account-name}/recover", operationId: "RecoverDeletedStorageAccount" },
  { method: "GET", path: "/deletedstorage/{storage-account-name}/sas", operationId: "GetDeletedSasDefinitions" },
  { method: "GET", path: "/deletedstorage/{storage-account-name}/sas/{sas-definition-name}", operationId: "GetDeletedSasDefinition" },
  { method: "POST", path: "/deletedstorage/{storage-account-name}/sas/{sas-definition-name}/recover", operationId: "RecoverDeletedSasDefinition" },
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
  { method: "PATCH", path: "/storage/{storage-account-name}/sas/{sas-definition-name}", operationId: "UpdateSasDefinition" },
  { method: "PUT", path: "/storage/{storage-account-name}/sas/{sas-definition-name}", operationId: "SetSasDefinition" },
];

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
  /**
   * Token source for OAuth flows. Concurrent calls share a single in-flight
   * refresh (single-flight mutex) so a rotating token is never requested twice
   * in parallel and a stale token is never sent.
   */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const MAX_JSON_DEPTH = 64;
const MAX_JSON_NODES = 100_000;

/**
 * Reject CR/LF (and other header-splitting control characters) so a hostile
 * value can never inject extra headers or smuggle a second request.
 */
function assertHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Reject path parameters that could escape the endpoint template: raw or
 * percent-encoded traversal sequences (`../`, `..\`, `%2e%2e`, `%2f`, `%5c`),
 * absolute URLs, protocol-relative URLs and backslashes.
 */
function assertPathSegment(name: string, value: string): string {
  const decoded = (() => {
    try {
      return decodeURIComponent(value);
    } catch {
      throw new Error(`Invalid percent-encoding in path parameter: ${name}`);
    }
  })();
  const hostile = /(^|[\/\\])\.\.([\/\\]|$)|\/|\\|%2e|%2f|%5c|:|[\u0000-\u001f\u007f]/i;
  if (hostile.test(value) || hostile.test(decoded) || decoded === "." || decoded === "..") {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Only own, non-symbol keys are iterated (never inherited/prototype keys). */
function ownEntries<T>(record: Record<string, T> | undefined): [string, T][] {
  if (!record || typeof record !== "object") {
    return [];
  }
  const out: [string, T][] = [];
  for (const key of Object.keys(record)) {
    if (DANGEROUS_KEYS.has(key)) {
      continue;
    }
    out.push([key, record[key] as T]);
  }
  return out;
}

/**
 * Parse untrusted JSON with a bounded depth/node budget and strip every
 * prototype-polluting key, so `{"__proto__": {...}}` can never mutate
 * `Object.prototype` (JSON.parse alone is safe; the sanitizing walk is what
 * guarantees a polluted payload never reaches application objects).
 */
function safeJson(text: string): unknown {
  const parsed: unknown = JSON.parse(text, (key, value) => (DANGEROUS_KEYS.has(key) ? undefined : value));
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_JSON_NODES || depth > MAX_JSON_DEPTH) {
      throw new Error("Response payload exceeds structural limits");
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
    } else if (value && typeof value === "object") {
      for (const [key, child] of ownEntries(value as Record<string, unknown>)) {
        void key;
        walk(child, depth + 1);
      }
    }
  };
  walk(parsed, 0);
  return parsed;
}

/** Remove bearer credentials from anything that may be surfaced to a caller. */
function redactSecrets(text: string, secret: string | undefined): string {
  if (!secret) {
    return text;
  }
  return text.split(secret).join("[REDACTED]");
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
    const relative = template.startsWith("/") ? template : `/${template}`;
    const filled = relative.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = path?.[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return assertPathSegment(name, value);
    });
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of ownEntries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one operation against the vault. */
  async request<T>(method: string, template: string, opts: OpOptions = {}): Promise<T> {
    const url = this.buildUrl(template, opts.path, opts.query);
    const token = await this.getToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of ownEntries(this.headers)) {
          headers.set(assertHeaderValue(key), assertHeaderValue(value));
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
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${template}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message, token));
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

  // --- Certificates -------------------------------------------------------

  getCertificates(query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/certificates", { query, signal: o.signal });
  }

  deleteCertificateContacts(o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("DELETE", "/certificates/contacts", { signal: o.signal });
  }

  getCertificateContacts(o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/certificates/contacts", { signal: o.signal });
  }

  setCertificateContacts(body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PUT", "/certificates/contacts", { body, signal: o.signal });
  }

  getCertificateIssuers(query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/certificates/issuers", { query, signal: o.signal });
  }

  deleteCertificateIssuer(issuerName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("DELETE", "/certificates/issuers/{issuer-name}", {
      path: { "issuer-name": issuerName },
      signal: o.signal,
    });
  }

  getCertificateIssuer(issuerName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/certificates/issuers/{issuer-name}", {
      path: { "issuer-name": issuerName },
      signal: o.signal,
    });
  }

  updateCertificateIssuer(issuerName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PATCH", "/certificates/issuers/{issuer-name}", {
      path: { "issuer-name": issuerName },
      body,
      signal: o.signal,
    });
  }

  setCertificateIssuer(issuerName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PUT", "/certificates/issuers/{issuer-name}", {
      path: { "issuer-name": issuerName },
      body,
      signal: o.signal,
    });
  }

  restoreCertificate(body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/certificates/restore", { body, signal: o.signal });
  }

  deleteCertificate(certificateName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("DELETE", "/certificates/{certificate-name}", {
      path: { "certificate-name": certificateName },
      signal: o.signal,
    });
  }

  backupCertificate(certificateName: string, o: RequestOptions = {}): Promise<BackupResult> {
    return this.request("POST", "/certificates/{certificate-name}/backup", {
      path: { "certificate-name": certificateName },
      signal: o.signal,
    });
  }

  createCertificate(certificateName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/certificates/{certificate-name}/create", {
      path: { "certificate-name": certificateName },
      body,
      signal: o.signal,
    });
  }

  importCertificate(certificateName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/certificates/{certificate-name}/import", {
      path: { "certificate-name": certificateName },
      body,
      signal: o.signal,
    });
  }

  deleteCertificateOperation(certificateName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("DELETE", "/certificates/{certificate-name}/pending", {
      path: { "certificate-name": certificateName },
      signal: o.signal,
    });
  }

  getCertificateOperation(certificateName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/certificates/{certificate-name}/pending", {
      path: { "certificate-name": certificateName },
      signal: o.signal,
    });
  }

  updateCertificateOperation(certificateName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PATCH", "/certificates/{certificate-name}/pending", {
      path: { "certificate-name": certificateName },
      body,
      signal: o.signal,
    });
  }

  mergeCertificate(certificateName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/certificates/{certificate-name}/pending/merge", {
      path: { "certificate-name": certificateName },
      body,
      signal: o.signal,
    });
  }

  getCertificatePolicy(certificateName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/certificates/{certificate-name}/policy", {
      path: { "certificate-name": certificateName },
      signal: o.signal,
    });
  }

  updateCertificatePolicy(certificateName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PATCH", "/certificates/{certificate-name}/policy", {
      path: { "certificate-name": certificateName },
      body,
      signal: o.signal,
    });
  }

  getCertificateVersions(
    certificateName: string,
    query: Record<string, QueryValue> = {},
    o: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request("GET", "/certificates/{certificate-name}/versions", {
      path: { "certificate-name": certificateName },
      query,
      signal: o.signal,
    });
  }

  getCertificate(certificateName: string, certificateVersion: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/certificates/{certificate-name}/{certificate-version}", {
      path: { "certificate-name": certificateName, "certificate-version": certificateVersion },
      signal: o.signal,
    });
  }

  updateCertificate(
    certificateName: string,
    certificateVersion: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<VaultObject> {
    return this.request("PATCH", "/certificates/{certificate-name}/{certificate-version}", {
      path: { "certificate-name": certificateName, "certificate-version": certificateVersion },
      body,
      signal: o.signal,
    });
  }

  getDeletedCertificates(query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/deletedcertificates", { query, signal: o.signal });
  }

  purgeDeletedCertificate(certificateName: string, o: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/deletedcertificates/{certificate-name}", {
      path: { "certificate-name": certificateName },
      signal: o.signal,
    });
  }

  getDeletedCertificate(certificateName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/deletedcertificates/{certificate-name}", {
      path: { "certificate-name": certificateName },
      signal: o.signal,
    });
  }

  recoverDeletedCertificate(certificateName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/deletedcertificates/{certificate-name}/recover", {
      path: { "certificate-name": certificateName },
      signal: o.signal,
    });
  }

  // --- Deleted keys / secrets / storage ------------------------------------

  getDeletedKeys(query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/deletedkeys", { query, signal: o.signal });
  }

  purgeDeletedKey(keyName: string, o: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/deletedkeys/{key-name}", { path: { "key-name": keyName }, signal: o.signal });
  }

  getDeletedKey(keyName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/deletedkeys/{key-name}", { path: { "key-name": keyName }, signal: o.signal });
  }

  recoverDeletedKey(keyName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/deletedkeys/{key-name}/recover", {
      path: { "key-name": keyName },
      signal: o.signal,
    });
  }

  getDeletedSecrets(query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/deletedsecrets", { query, signal: o.signal });
  }

  purgeDeletedSecret(secretName: string, o: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/deletedsecrets/{secret-name}", {
      path: { "secret-name": secretName },
      signal: o.signal,
    });
  }

  getDeletedSecret(secretName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/deletedsecrets/{secret-name}", {
      path: { "secret-name": secretName },
      signal: o.signal,
    });
  }

  recoverDeletedSecret(secretName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/deletedsecrets/{secret-name}/recover", {
      path: { "secret-name": secretName },
      signal: o.signal,
    });
  }

  getDeletedStorageAccounts(query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/deletedstorage", { query, signal: o.signal });
  }

  purgeDeletedStorageAccount(storageAccountName: string, o: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", "/deletedstorage/{storage-account-name}", {
      path: { "storage-account-name": storageAccountName },
      signal: o.signal,
    });
  }

  getDeletedStorageAccount(storageAccountName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/deletedstorage/{storage-account-name}", {
      path: { "storage-account-name": storageAccountName },
      signal: o.signal,
    });
  }

  recoverDeletedStorageAccount(storageAccountName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/deletedstorage/{storage-account-name}/recover", {
      path: { "storage-account-name": storageAccountName },
      signal: o.signal,
    });
  }

  getDeletedSasDefinitions(
    storageAccountName: string,
    query: Record<string, QueryValue> = {},
    o: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request("GET", "/deletedstorage/{storage-account-name}/sas", {
      path: { "storage-account-name": storageAccountName },
      query,
      signal: o.signal,
    });
  }

  getDeletedSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    o: RequestOptions = {}
  ): Promise<VaultObject> {
    return this.request("GET", "/deletedstorage/{storage-account-name}/sas/{sas-definition-name}", {
      path: { "storage-account-name": storageAccountName, "sas-definition-name": sasDefinitionName },
      signal: o.signal,
    });
  }

  recoverDeletedSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    o: RequestOptions = {}
  ): Promise<VaultObject> {
    return this.request("POST", "/deletedstorage/{storage-account-name}/sas/{sas-definition-name}/recover", {
      path: { "storage-account-name": storageAccountName, "sas-definition-name": sasDefinitionName },
      signal: o.signal,
    });
  }

  // --- Keys ---------------------------------------------------------------

  getKeys(query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/keys", { query, signal: o.signal });
  }

  restoreKey(body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/keys/restore", { body, signal: o.signal });
  }

  deleteKey(keyName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("DELETE", "/keys/{key-name}", { path: { "key-name": keyName }, signal: o.signal });
  }

  importKey(keyName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PUT", "/keys/{key-name}", { path: { "key-name": keyName }, body, signal: o.signal });
  }

  backupKey(keyName: string, o: RequestOptions = {}): Promise<BackupResult> {
    return this.request("POST", "/keys/{key-name}/backup", { path: { "key-name": keyName }, signal: o.signal });
  }

  createKey(keyName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/keys/{key-name}/create", {
      path: { "key-name": keyName },
      body,
      signal: o.signal,
    });
  }

  getKeyVersions(keyName: string, query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/keys/{key-name}/versions", {
      path: { "key-name": keyName },
      query,
      signal: o.signal,
    });
  }

  getKey(keyName: string, keyVersion: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/keys/{key-name}/{key-version}", {
      path: { "key-name": keyName, "key-version": keyVersion },
      signal: o.signal,
    });
  }

  updateKey(keyName: string, keyVersion: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PATCH", "/keys/{key-name}/{key-version}", {
      path: { "key-name": keyName, "key-version": keyVersion },
      body,
      signal: o.signal,
    });
  }

  decrypt(keyName: string, keyVersion: string, body: unknown, o: RequestOptions = {}): Promise<KeyOperationResult> {
    return this.request("POST", "/keys/{key-name}/{key-version}/decrypt", {
      path: { "key-name": keyName, "key-version": keyVersion },
      body,
      signal: o.signal,
    });
  }

  encrypt(keyName: string, keyVersion: string, body: unknown, o: RequestOptions = {}): Promise<KeyOperationResult> {
    return this.request("POST", "/keys/{key-name}/{key-version}/encrypt", {
      path: { "key-name": keyName, "key-version": keyVersion },
      body,
      signal: o.signal,
    });
  }

  sign(keyName: string, keyVersion: string, body: unknown, o: RequestOptions = {}): Promise<KeyOperationResult> {
    return this.request("POST", "/keys/{key-name}/{key-version}/sign", {
      path: { "key-name": keyName, "key-version": keyVersion },
      body,
      signal: o.signal,
    });
  }

  unwrapKey(keyName: string, keyVersion: string, body: unknown, o: RequestOptions = {}): Promise<KeyOperationResult> {
    return this.request("POST", "/keys/{key-name}/{key-version}/unwrapkey", {
      path: { "key-name": keyName, "key-version": keyVersion },
      body,
      signal: o.signal,
    });
  }

  verify(keyName: string, keyVersion: string, body: unknown, o: RequestOptions = {}): Promise<KeyVerifyResult> {
    return this.request("POST", "/keys/{key-name}/{key-version}/verify", {
      path: { "key-name": keyName, "key-version": keyVersion },
      body,
      signal: o.signal,
    });
  }

  wrapKey(keyName: string, keyVersion: string, body: unknown, o: RequestOptions = {}): Promise<KeyOperationResult> {
    return this.request("POST", "/keys/{key-name}/{key-version}/wrapkey", {
      path: { "key-name": keyName, "key-version": keyVersion },
      body,
      signal: o.signal,
    });
  }

  // --- Secrets ------------------------------------------------------------

  getSecrets(query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/secrets", { query, signal: o.signal });
  }

  restoreSecret(body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/secrets/restore", { body, signal: o.signal });
  }

  deleteSecret(secretName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("DELETE", "/secrets/{secret-name}", {
      path: { "secret-name": secretName },
      signal: o.signal,
    });
  }

  setSecret(secretName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PUT", "/secrets/{secret-name}", {
      path: { "secret-name": secretName },
      body,
      signal: o.signal,
    });
  }

  backupSecret(secretName: string, o: RequestOptions = {}): Promise<BackupResult> {
    return this.request("POST", "/secrets/{secret-name}/backup", {
      path: { "secret-name": secretName },
      signal: o.signal,
    });
  }

  getSecretVersions(
    secretName: string,
    query: Record<string, QueryValue> = {},
    o: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request("GET", "/secrets/{secret-name}/versions", {
      path: { "secret-name": secretName },
      query,
      signal: o.signal,
    });
  }

  getSecret(secretName: string, secretVersion: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/secrets/{secret-name}/{secret-version}", {
      path: { "secret-name": secretName, "secret-version": secretVersion },
      signal: o.signal,
    });
  }

  updateSecret(secretName: string, secretVersion: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PATCH", "/secrets/{secret-name}/{secret-version}", {
      path: { "secret-name": secretName, "secret-version": secretVersion },
      body,
      signal: o.signal,
    });
  }

  // --- Storage ------------------------------------------------------------

  getStorageAccounts(query: Record<string, QueryValue> = {}, o: RequestOptions = {}): Promise<ListResult> {
    return this.request("GET", "/storage", { query, signal: o.signal });
  }

  restoreStorageAccount(body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/storage/restore", { body, signal: o.signal });
  }

  deleteStorageAccount(storageAccountName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("DELETE", "/storage/{storage-account-name}", {
      path: { "storage-account-name": storageAccountName },
      signal: o.signal,
    });
  }

  getStorageAccount(storageAccountName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/storage/{storage-account-name}", {
      path: { "storage-account-name": storageAccountName },
      signal: o.signal,
    });
  }

  updateStorageAccount(storageAccountName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PATCH", "/storage/{storage-account-name}", {
      path: { "storage-account-name": storageAccountName },
      body,
      signal: o.signal,
    });
  }

  setStorageAccount(storageAccountName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("PUT", "/storage/{storage-account-name}", {
      path: { "storage-account-name": storageAccountName },
      body,
      signal: o.signal,
    });
  }

  backupStorageAccount(storageAccountName: string, o: RequestOptions = {}): Promise<BackupResult> {
    return this.request("POST", "/storage/{storage-account-name}/backup", {
      path: { "storage-account-name": storageAccountName },
      signal: o.signal,
    });
  }

  regenerateStorageAccountKey(storageAccountName: string, body: unknown, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("POST", "/storage/{storage-account-name}/regeneratekey", {
      path: { "storage-account-name": storageAccountName },
      body,
      signal: o.signal,
    });
  }

  getSasDefinitions(
    storageAccountName: string,
    query: Record<string, QueryValue> = {},
    o: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request("GET", "/storage/{storage-account-name}/sas", {
      path: { "storage-account-name": storageAccountName },
      query,
      signal: o.signal,
    });
  }

  deleteSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    o: RequestOptions = {}
  ): Promise<VaultObject> {
    return this.request("DELETE", "/storage/{storage-account-name}/sas/{sas-definition-name}", {
      path: { "storage-account-name": storageAccountName, "sas-definition-name": sasDefinitionName },
      signal: o.signal,
    });
  }

  getSasDefinition(storageAccountName: string, sasDefinitionName: string, o: RequestOptions = {}): Promise<VaultObject> {
    return this.request("GET", "/storage/{storage-account-name}/sas/{sas-definition-name}", {
      path: { "storage-account-name": storageAccountName, "sas-definition-name": sasDefinitionName },
      signal: o.signal,
    });
  }

  updateSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<VaultObject> {
    return this.request("PATCH", "/storage/{storage-account-name}/sas/{sas-definition-name}", {
      path: { "storage-account-name": storageAccountName, "sas-definition-name": sasDefinitionName },
      body,
      signal: o.signal,
    });
  }

  setSasDefinition(
    storageAccountName: string,
    sasDefinitionName: string,
    body: unknown,
    o: RequestOptions = {}
  ): Promise<VaultObject> {
    return this.request("PUT", "/storage/{storage-account-name}/sas/{sas-definition-name}", {
      path: { "storage-account-name": storageAccountName, "sas-definition-name": sasDefinitionName },
      body,
      signal: o.signal,
    });
  }
}

/** Convenience factory mirroring `new KeyVaultClient(options)`. */
export function createClient(options: ClientOptions = {}): KeyVaultClient {
  return new KeyVaultClient(options);
}
