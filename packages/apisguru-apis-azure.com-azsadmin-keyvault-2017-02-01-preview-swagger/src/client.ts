/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Key Vault
 * Management API
 * (`apisguru-apis-azure.com-azsadmin-keyvault-2017-02-01-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.KeyVault.Admin/operations";

/** 100% of the operations defined in the Key Vault admin OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Contains the localized display information for one operation. */
export interface Display {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Describes a supported rest operation. */
export interface Operation {
  readonly display?: Display;
  readonly name?: string;
}

/** List of operations, optionally paged through `nextLink`. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Base Resource Object shared by Azure Stack admin resources. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Constructor options for {@link KeyVaultAdminClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-02-01-preview`. */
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

const DEFAULT_BASE_URL = "https://management.local.azurestack.external";
const DEFAULT_API_VERSION = "2017-02-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function isOperationList(value: unknown): value is OperationList {
  return typeof value === "object" && value !== null;
}

/**
 * Typed client for the Azure Stack Admin Key Vault Management API.
 *
 * @example
 * const client = new KeyVaultAdminClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class KeyVaultAdminClient {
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

  /** `GET /providers/Microsoft.KeyVault.Admin/operations` - lists supported rest operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationList> {
    const result = await this.sendRaw("GET", OPERATIONS_PATH, { signal: options.signal });
    return isOperationList(result.data) ? (result.data as OperationList) : { value: [] };
  }

  /**
   * Follows `nextLink` starting from {@link listOperations} and returns every
   * operation across all pages.
   */
  async listAllOperations(options: RequestOptions = {}): Promise<readonly Operation[]> {
    const collected: Operation[] = [];
    let page = await this.listOperations(options);
    for (let guard = 0; guard < 100; guard += 1) {
      for (const entry of page.value ?? []) {
        collected.push(entry);
      }
      const next = page.nextLink;
      if (next === undefined || next.length === 0) {
        return collected;
      }
      page = await this.followNextLink(next, options);
    }
    return collected;
  }

  private async followNextLink(nextLink: string, options: RequestOptions): Promise<OperationList> {
    const target = new URL(nextLink, this.baseUrl);
    const origin = new URL(this.baseUrl).origin;
    if (target.origin !== origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    const result = await this.sendRaw("GET", `${target.pathname}${target.search}`, {
      signal: options.signal,
      absolute: true,
    });
    return isOperationList(result.data) ? (result.data as OperationList) : { value: [] };
  }

  private async sendRaw(
    method: string,
    path: string,
    options: SendOptions & { readonly absolute?: boolean }
  ): Promise<RawResult> {
    const url = options.absolute
      ? new URL(path, this.baseUrl)
      : this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.absolute) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
          return { status: response.status, data: parsed };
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
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new KeyVaultAdminClient(options)`. */
export function createClient(options: ClientOptions = {}): KeyVaultAdminClient {
  return new KeyVaultAdminClient(options);
}
