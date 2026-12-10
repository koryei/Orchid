/**
 * Zero-dependency TypeScript SDK for the Azure SQL Managed Instance TDE
 * Certificates API
 * (`apisguru-apis-azure.com-sql-managedinstancetdecertificates-2017-10-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Path template of the TDE certificates operation. */
export const TDE_CERTIFICATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/tdeCertificates";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: TDE_CERTIFICATES_PATH,
    operationId: "ManagedInstanceTdeCertificates_Create",
  },
];

/** The API version of the OpenAPI document this SDK targets. */
export const API_VERSION = "2017-10-01-preview";

/** Default API root taken from the `servers` entry of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties of a TDE certificate payload. */
export interface TdeCertificateProperties {
  /** The certificate password. */
  certPassword?: string;
  /** The base64 encoded certificate private blob. */
  privateBlob: string;
}

/** A TDE certificate that can be uploaded into a managed instance. */
export interface TdeCertificate {
  /** Resource ID (read-only, returned by the service). */
  id?: string;
  /** Resource name (read-only, returned by the service). */
  name?: string;
  /** Resource type (read-only, returned by the service). */
  type?: string;
  /** Certificate properties. */
  properties?: TdeCertificateProperties;
}

/** Path parameters shared by every operation of this API. */
export interface PathParams {
  subscriptionId: string;
  resourceGroupName: string;
  managedInstanceName: string;
}

/** Parameters accepted by {@link OrchidClient.createManagedInstanceTdeCertificate}. */
export interface CreateTdeCertificateParams extends PathParams {
  /** The requested TDE certificate to be created or updated. */
  body: TdeCertificate;
  /** Overrides the default `api-version` query parameter. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM_NAMES = ["subscriptionId", "resourceGroupName", "managedInstanceName"] as const;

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

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error("Invalid path parameter (traversal blocked)");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure SQL Managed Instance TDE Certificates API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * await client.createManagedInstanceTdeCertificate({
 *   subscriptionId: "00000000-0000-0000-0000-000000000001",
 *   resourceGroupName: "rg-test",
 *   managedInstanceName: "mi-test",
 *   body: { properties: { privateBlob: "BASE64", certPassword: "secret" } },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** Expand `{param}` placeholders of an OpenAPI path template. */
  expandPath(template: string, params: PathParams): string {
    let out = template;
    for (const name of PATH_PARAM_NAMES) {
      out = out.replace(`{${name}}`, encodePathSegment(params[name]));
    }
    return out;
  }

  /**
   * `POST .../tdeCertificates` ({@link SDK_ENDPOINTS}) — creates a TDE
   * certificate for a given managed instance.
   */
  async createManagedInstanceTdeCertificate(
    params: CreateTdeCertificateParams,
    options: RequestOptions = {}
  ): Promise<TdeCertificate | undefined> {
    const path = this.expandPath(TDE_CERTIFICATES_PATH, params);
    return this.request<TdeCertificate | undefined>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? API_VERSION },
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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
