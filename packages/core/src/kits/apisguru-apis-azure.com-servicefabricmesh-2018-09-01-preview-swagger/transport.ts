/**
 * Request engine of the Service Fabric Mesh SDK: one `request` method covers
 * every operation of the table, with timeout, retry, single-flight token
 * refresh, origin pinning and secret redaction. Only Web Standards are used.
 */
import { OPERATIONS, type Operation } from "./table";
import type { MeshOperations } from "./surface";
import {
  applyQuery,
  encodePayload,
  fillPath,
  paramNames,
  parseBody,
  pause,
  redact,
  retryDelay,
  safeHeader,
  unsafe,
} from "./security";
import type {
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
  RequestParams,
} from "./types";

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-09-01-preview";

/** Every operation method is installed at construction time from the table. */
export type OperationMethods = Record<string, (...args: unknown[]) => Promise<unknown>>;

/** The generic request surface shared by every operation method. */
export interface MeshClientEngine {
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL;
  request<T>(method: string, pathTemplate: string, params?: RequestParams): Promise<T>;
}

/** Full public contract: every operation method plus the generic engine. */
export type MeshClientContract = MeshOperations & MeshClientEngine;

export class ServiceFabricMeshClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly provider: (() => Promise<string>) | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly sender: FetchLike;
  private pending: Promise<string> | null = null;
  private cached: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.provider = options.tokenProvider;
    this.extra = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.sender = options.fetch ?? globalThis.fetch;

    const surfaces = this as unknown as OperationMethods;
    for (const [name, verb, path, extra] of OPERATIONS as readonly Operation[]) {
      const count = paramNames(path).length;
      const wide = extra === undefined ? 0 : 1;
      surfaces[name] = (...args: unknown[]): Promise<unknown> =>
        this.dispatch(
          verb,
          path,
          args,
          args.length > count + wide ? (args[args.length - 1] as RequestOptions) : undefined,
          extra === "b" ? args[count] : undefined,
          extra === "q" ? { tail: args[count] as QueryValue } : undefined
        );
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    let base: URL;
    try {
      base = new URL(this.baseUrl);
    } catch {
      throw new Error("Invalid base URL");
    }
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Base URL must not embed credentials");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    applyQuery(url, query);
    return url;
  }

  /** Execute any OpenAPI operation by method and path template. */
  async request<T>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<T> {
    const path = fillPath(pathTemplate, params.pathParams ?? {});
    const verb = method.toUpperCase();
    if (!/^[A-Z]+$/.test(verb)) {
      throw new Error(`Invalid HTTP method: ${verb.replace(/[\r\n]/g, "")}`);
    }
    return (await this.sendRaw(verb, path, params)) as T;
  }

  /** Positional-argument dispatcher shared by every generated operation method. */
  private dispatch<T>(
    method: string,
    path: string,
    args: readonly unknown[],
    options?: RequestOptions,
    body?: unknown,
    query?: Readonly<Record<string, QueryValue>>
  ): Promise<T> {
    const pathParams: Record<string, string> = {};
    const names = paramNames(path);
    for (let index = 0; index < names.length; index += 1) {
      pathParams[names[index] as string] = args[index] as string;
    }
    return this.request<T>(method, path, { pathParams, body, query, signal: options?.signal });
  }

  /**
   * Resolve the bearer token, collapsing concurrent callers onto one in-flight
   * refresh so an OAuth refresh race cannot fan out into N provider calls.
   * A failed refresh clears the cache so the next caller can retry.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.token;
    }
    if (this.cached !== undefined) {
      return this.cached;
    }
    if (this.pending === null) {
      this.pending = this.provider().finally(() => {
        this.pending = null;
      });
    }
    const token = await this.pending;
    this.cached = token;
    return token;
  }

  private async sendRaw(method: string, path: string, params: RequestParams): Promise<unknown> {
    const url = this.buildUrl(path, { ...params.query, "api-version": this.apiVersion });
    const body = encodePayload(params.body);
    const token = await this.resolveToken();

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      params.signal?.addEventListener("abort", forward, { once: true });
      try {
        if (params.signal?.aborted === true) {
          throw new Error("Request aborted");
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          if (!unsafe(key.toLowerCase())) {
            headers.set(key, safeHeader(value));
          }
        }
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeader(token)}`);
        }

        const response = await this.sender(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const data = parseBody(await response.text(), response.ok, ApiError);

        if (response.ok) {
          return data;
        }
        const status = response.status;
        if ((status === 429 || status === 502 || status === 503 || status === 504) && attempt < this.retries) {
          await pause(retryDelay(response.headers.get("Retry-After"), this.delay, attempt), params.signal);
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, data);
      } catch (error) {
        if (error instanceof ApiError || controller.signal.aborted || params.signal?.aborted === true) {
          throw error;
        }
        if (attempt >= this.retries) {
          const message = error instanceof Error ? error.message : String(error);
          throw new Error(`Request failed: ${method} ${path}: ${redact(message, [token, this.token])}`);
        }
        await pause(this.delay * (attempt + 1), params.signal);
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/**
 * The constructor installs every operation method of the table on the
 * instance, so a client also satisfies the typed {@link MeshOperations}
 * interface even though the class body only declares the generic engine.
 */
export interface ServiceFabricMeshClient extends MeshOperations {}

/** Convenience factory mirroring `new ServiceFabricMeshClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceFabricMeshClient {
  return new ServiceFabricMeshClient(options);
}
