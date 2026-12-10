/**
 * Zero-dependency TypeScript SDK for the Azure Attestation data-plane API
 * (`apisguru-apis-azure.com-attestation-2018-09-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Attestation OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/.well-known/openid-configuration", operationId: "MetadataConfiguration_Get" },
  { method: "GET", path: "/certs", operationId: "Certs_Get" },
  { method: "GET", path: "/operations/policy/current", operationId: "Policy_Get" },
  { method: "POST", path: "/operations/policy/current", operationId: "Policy_Reset" },
  { method: "PUT", path: "/operations/policy/current", operationId: "Policy_Set" },
  { method: "POST", path: "/operations/policy/updatepolicy", operationId: "Policy_PrepareToSet" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Trusted execution environments accepted by the policy operations. */
export const TEE_KINDS = ["SgxEnclave", "OpenEnclave", "CyResComponent", "AzureGuest"] as const;

/** Specifies the trusted execution environment used to validate the evidence. */
export type TeeKind = (typeof TEE_KINDS)[number];

/** Attestation policy document wrapper. */
export interface AttestationPolicy {
  readonly policy?: string;
}

/** An error response body from Attestation. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
}

/** An error response from Attestation. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** OpenID metadata document describing the attestation signing keys in use. */
export type MetadataConfiguration = Readonly<Record<string, unknown>>;

/** Signing certificates document served by the attestation service. */
export type AttestationCertificates = Readonly<Record<string, unknown>>;

/** Query parameters shared by every policy operation. */
export interface PolicyParams {
  /** The trusted execution environment the policy applies to. */
  readonly tee: TeeKind;
}

/** Constructor options for {@link AttestationClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-09-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2018-09-01-preview";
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
  readonly jsonBody?: unknown;
  readonly textBody?: string;
  readonly accept?: string;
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      return text;
    }
    return text;
  }
}

/**
 * Typed client for the Azure Attestation data-plane API.
 *
 * @example
 * const client = new AttestationClient({ baseUrl: "https://mytenant.attest.azure.net", token });
 * const policy = await client.getPolicy({ tee: "SgxEnclave" });
 */
export class AttestationClient {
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

  /** `GET /.well-known/openid-configuration` - metadata about the signing keys in use. */
  async getMetadataConfiguration(options: RequestOptions = {}): Promise<MetadataConfiguration> {
    return this.send<MetadataConfiguration>("GET", "/.well-known/openid-configuration", {
      signal: options.signal,
    });
  }

  /** `GET /certs` - attestation signing certificates in use by the service. */
  async getCertificates(options: RequestOptions = {}): Promise<AttestationCertificates> {
    return this.send<AttestationCertificates>("GET", "/certs", { signal: options.signal });
  }

  /** `GET /operations/policy/current` - current policy for a given kind of TEE. */
  async getPolicy(params: PolicyParams, options: RequestOptions = {}): Promise<AttestationPolicy> {
    return this.send<AttestationPolicy>("GET", "/operations/policy/current", {
      query: { tee: params.tee },
      signal: options.signal,
    });
  }

  /** `POST /operations/policy/current` - reset the policy to the service default. */
  async resetPolicy(params: PolicyParams, jws: string, options: RequestOptions = {}): Promise<string> {
    const data = await this.send<unknown>("POST", "/operations/policy/current", {
      query: { tee: params.tee },
      textBody: jws,
      signal: options.signal,
    });
    return typeof data === "string" ? data : JSON.stringify(data ?? "");
  }

  /** `PUT /operations/policy/current` - set the policy for a given kind of TEE. */
  async setPolicy(params: PolicyParams, jws: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("PUT", "/operations/policy/current", {
      query: { tee: params.tee },
      textBody: jws,
      signal: options.signal,
    });
  }

  /** `POST /operations/policy/updatepolicy` - stage a new policy document. */
  async prepareToSetPolicy(
    params: PolicyParams,
    jws: string,
    options: RequestOptions = {}
  ): Promise<string> {
    const data = await this.send<unknown>("POST", "/operations/policy/updatepolicy", {
      query: { tee: params.tee },
      textBody: jws,
      accept: "text/plain",
      signal: options.signal,
    });
    return typeof data === "string" ? data : JSON.stringify(data ?? "");
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.textBody ?? (options.jsonBody === undefined ? undefined : JSON.stringify(options.jsonBody));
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
        headers.set("Accept", options.accept ?? "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", options.textBody === undefined ? "application/json" : "text/plain");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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

/** Convenience factory mirroring `new AttestationClient(options)`. */
export function createClient(options: ClientOptions = {}): AttestationClient {
  return new AttestationClient(options);
}
