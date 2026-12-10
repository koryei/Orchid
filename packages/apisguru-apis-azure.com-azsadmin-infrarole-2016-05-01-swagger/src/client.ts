/**
 * Zero-dependency TypeScript SDK for the Azure Stack Fabric Admin
 * Infrastructure Role API
 * (`apisguru-apis-azure.com-azsadmin-infrarole-2016-05-01-swagger`).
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

const INFRA_ROLES_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/infraRoles";

const INFRA_ROLE_ITEM = `${INFRA_ROLES_BASE}/{infraRole}`;

/** 100% of the operations defined in the InfraRole OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: INFRA_ROLES_BASE, operationId: "InfraRoles_List" },
  { method: "GET", path: INFRA_ROLE_ITEM, operationId: "InfraRoles_Get" },
  { method: "POST", path: `${INFRA_ROLE_ITEM}/Restart`, operationId: "InfraRoles_Restart" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Dictionary of string key-value pairs. */
export type StringDictionary = Record<string, string>;

/** Infrastructure role properties. */
export interface InfraRoleModel {
  readonly displayName?: string;
  readonly instances?: readonly string[];
  readonly restartable?: boolean;
}

/** Infrastructure role description. */
export interface InfraRole {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: InfraRoleModel;
  readonly tags?: StringDictionary;
  readonly type?: string;
}

/** Pageable list of infrastructure roles. */
export interface InfraRoleList {
  readonly nextLink?: string;
  readonly value?: readonly InfraRole[];
}

/** Constructor options for {@link InfraRoleClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-05-01`. */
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

/** Parameters identifying one infrastructure role inside a fabric location. */
export interface InfraRoleRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly location: string;
  readonly infraRole: string;
}

/** Parameters scoping a collection request to one fabric location. */
export interface InfraRoleScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly location: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-05-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Stack Fabric Admin Infrastructure Role API.
 *
 * @example
 * const client = new InfraRoleClient({ token: process.env.AZURE_TOKEN });
 * const roles = await client.listInfraRoles({ subscriptionId, resourceGroupName, location });
 */
export class InfraRoleClient {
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
    if (path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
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

  /** `GET .../infraRoles` - returns a list of all infrastructure roles at a location. */
  async listInfraRoles(
    params: InfraRoleScope & { filter?: string },
    options: RequestOptions = {}
  ): Promise<InfraRoleList> {
    const path = fillPath(INFRA_ROLES_BASE, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      location: params.location,
    });
    return this.send<InfraRoleList>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET .../infraRoles/{infraRole}` - returns the requested infrastructure role. */
  async getInfraRole(ref: InfraRoleRef, options: RequestOptions = {}): Promise<InfraRole> {
    return this.send<InfraRole>("GET", this.infraRolePath(ref), { signal: options.signal });
  }

  /** `POST .../infraRoles/{infraRole}/Restart` - restarts the requested infrastructure role. */
  async restartInfraRole(ref: InfraRoleRef, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("POST", `${this.infraRolePath(ref)}/Restart`, { signal: options.signal });
  }

  private infraRolePath(ref: InfraRoleRef): string {
    return fillPath(INFRA_ROLE_ITEM, {
      subscriptionId: ref.subscriptionId,
      resourceGroupName: ref.resourceGroupName,
      location: ref.location,
      infraRole: ref.infraRole,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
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
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new InfraRoleClient(options)`. */
export function createClient(options: ClientOptions = {}): InfraRoleClient {
  return new InfraRoleClient(options);
}
