/**
 * Generic transport shared by every Cloud Deploy SDK method: one request
 * function with timeout, retry, abort forwarding and single-flight token
 * refresh, plus the installer that turns an endpoint table into methods on the
 * client prototype.
 */
import { ApiError } from "./types";
import type { ClientOptions, FetchLike, OperationInput, PathParams, QueryParams } from "./types";
import type { Route } from "./routes";
import {
  buildRequestUrl,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  serializeBody,
} from "./security";

/** Default API root taken from the OpenAPI document servers entry. */
export const DEFAULT_BASE_URL = "https://clouddeploy.googleapis.com";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum number of retries honoured regardless of caller input. */
const MAX_RETRIES_CAP = 10;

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
 * Typed client for the Cloud Deploy API.
 *
 * @example
 * const client = new CloudDeployClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const targets = await client.listTargets("projects/p/locations/l");
 */
export class CloudDeployClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private tokenPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = Math.min(Math.max(options.timeoutMs ?? 30_000, 1), 600_000);
    this.maxRetries = Math.min(Math.max(options.maxRetries ?? 2, 0), MAX_RETRIES_CAP);
    this.baseDelayMs = Math.max(options.baseDelayMs ?? 50, 0);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    return buildRequestUrl(this.baseUrl, pathTemplate, pathParams, query, this.apiKey);
  }

  /** Resolve the bearer token once, sharing a single in-flight refresh. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.tokenPromise === null) {
      this.tokenPromise = this.tokenProvider().then(
        (token) => {
          this.cachedToken = token;
          this.tokenPromise = null;
          return token;
        },
        (error: unknown) => {
          this.tokenPromise = null;
          throw error;
        }
      );
    }
    return this.tokenPromise;
  }

  /** Execute any operation described by a method, a path template and inputs. */
  async request<T>(method: string, pathTemplate: string, input: OperationInput = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, input.path, input.query);
    const bodyText = input.body === undefined ? undefined : serializeBody(input.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = bodyText;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.cachedToken = undefined;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

type RouteMethod = (id: string, ...rest: unknown[]) => Promise<unknown>;

/** Installs one method per endpoint table row on the client prototype. */
export function installRouteMethods(prototype: Record<string, RouteMethod>, routes: readonly Route[]): void {
  for (const [name, method, path, param, , hasBody] of routes) {
    prototype[name] = function routeMethod(this: CloudDeployClient, id: string, ...rest: unknown[]): Promise<unknown> {
      const input: { path: PathParams; query?: QueryParams; body?: unknown; signal?: AbortSignal } = {
        path: { [param]: id },
      };
      const offset = hasBody ? 1 : 0;
      if (hasBody) {
        input.body = rest[0];
      }
      const query = rest[offset];
      if (query !== undefined) {
        input.query = query as QueryParams;
      }
      const options = rest[offset + 1];
      if (options !== undefined) {
        Object.assign(input, options);
      }
      return this.request(method, path, input);
    };
  }
}
