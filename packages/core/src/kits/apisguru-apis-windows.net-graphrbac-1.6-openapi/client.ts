/**
 * Zero-dependency Graph RBAC client core: URL building, retrying dispatch,
 * single-flight token acquisition and route-table method installation.
 *
 * Built only on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type {
  EndpointSpec,
  FetchLike,
  JsonObject,
  PathParams,
  Query,
} from "./models.js";
import type {
  ClientOptions,
  DispatchOptions,
  RequestOptions,
  TokenProvider,
} from "./params.js";
import type { ClientSurface } from "./surface.js";
import { ROUTES, SDK_ENDPOINTS, type OperationId } from "./routes.js";
import { encodePathParam, hdr, isForbiddenKey, redactSecrets, sanitizeJson } from "./guards.js";

/** Default Graph API version sent as the `api-version` query parameter. */
export const API_VERSION = "1.6";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://graph.windows.net";

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status = 0;
  readonly body: unknown = undefined;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    Object.assign(this, { status, body });
  }
}

const RETRYABLE = /^(429|50[0234])$/;
const PLACEHOLDER = /\{([^}]+)\}/g;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Runtime signature of a generated client method. */
type Wrapper = (this: GraphClient, ...args: unknown[]) => Promise<unknown>;

/**
 * Build one typed client method from its route descriptor.
 *
 * Argument order is `pathParams..., query | body, options` and mirrors the
 * hand-written wrappers of the generated SDK surface.
 */
function method(id: OperationId, path: string, flags: number): Wrapper {
  const names: string[] = [];
  for (const match of path.matchAll(PLACEHOLDER)) {
    const name = match[1] ?? "";
    if (name !== "tenantID") {
      names.push(name);
    }
  }
  const need = names.length + (flags & 1 ? 1 : 0) + (flags & 2 ? 1 : 0);
  return function (this: GraphClient, ...args: unknown[]): Promise<unknown> {
    const dispatch: DispatchOptions = args.length > need ? { ...(args.pop() as RequestOptions) } : {};
    if (names.length > 0) {
      const pathParams: Record<string, string> = {};
      names.forEach((name, index) => {
        pathParams[name] = String(args[index]);
      });
      dispatch.pathParams = pathParams;
    }
    let next = names.length;
    if (flags & 1) {
      dispatch.query = args[next++] as Query;
    }
    if (flags & 2) {
      dispatch.body = args[next];
    }
    if (flags & 4) {
      dispatch.expectEmpty = true;
    }
    return this.request(id, dispatch);
  };
}

/** Typed surface of every generated client method (see `ClientSurface`). */
export interface GraphClient extends ClientSurface {}

/**
 * Typed client for the Azure AD Graph RBAC API.
 *
 * The generated methods come from the `ClientSurface` interface, which this
 * class implements at runtime through the route table.
 *
 * @example
 * const client = new GraphClient({ tenantId: "contoso.onmicrosoft.com", accessToken: token });
 * const { value } = await client.listApplications({ "$filter": "startswith(displayName,'a')" });
 */
export class GraphClient {
  private readonly o: ClientOptions;

  constructor(options: ClientOptions = {}) {
    this.o = options;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * `{tenantID}` defaults to the configured tenant; every other placeholder
   * must be supplied in `pathParams` and is validated for traversal payloads.
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Query): URL {
    const root = this.o.baseUrl ?? DEFAULT_BASE_URL;
    const base = new URL(root.endsWith("/") ? root : `${root}/`);
    if (!/^https?:$/.test(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const params: Record<string, string | number | undefined> = {};
    for (const [key, value] of Object.entries(pathParams ?? {})) {
      if (isForbiddenKey(key)) {
        throw new Error(`Unsafe path parameter name: ${key}`);
      }
      params[key] = value;
    }
    if (params.tenantID === undefined && this.o.tenantId !== undefined) {
      params.tenantID = this.o.tenantId;
    }
    const resolved = pathTemplate.replace(PLACEHOLDER, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const url = new URL(`${base.origin}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.o.apiVersion ?? API_VERSION);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isForbiddenKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value != null && value !== "") {
        const text = String(value);
        if (text.length > 8192) {
          throw new Error("Query parameter too long");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = JsonObject>(operationId: OperationId, options: DispatchOptions = {}): Promise<TOut> {
    const endpoint: (EndpointSpec & { operationId: OperationId }) | undefined = SDK_ENDPOINTS.find(
      (entry) => entry.operationId === operationId
    );
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const { method: verb, path } = endpoint;
    const url = this.buildUrl(path, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body));
    const max = this.o.maxRetries ?? 2;
    const delay = this.o.baseDelayMs ?? 50;
    const timeout = this.o.timeoutMs ?? 15_000;
    const fetchFn: FetchLike = this.o.fetch ?? globalThis.fetch;
    const provider = this.o.tokenProvider;
    const refresh = async (): Promise<string | undefined> =>
      provider === undefined ? this.o.accessToken : provider.getToken();
    let token = await refresh();

    for (let attempt = 0; attempt <= max; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const abort = (): void => controller.abort();
      options.signal?.addEventListener("abort", abort);
      try {
        const headers: Record<string, string> = { Accept: "application/json", ...this.o.headers, ...options.headers };
        for (const key of Object.keys(headers)) {
          headers[key] = hdr(key, headers[key] ?? "");
        }
        if (token !== undefined) {
          headers.Authorization = `Bearer ${hdr("Authorization", token)}`;
        }
        if (payload !== undefined) {
          headers["Content-Type"] = "application/json";
        }

        const response = await fetchFn(url, {
          method: verb,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        try {
          parsed = text ? JSON.parse(text) : undefined;
        } catch {
          parsed = text;
        }

        if (response.ok) {
          return (options.expectEmpty || parsed === undefined ? undefined : parsed) as TOut;
        }
        if (RETRYABLE.test(`${response.status}`) && attempt < max) {
          const retryAfter = Number(response.headers.get("Retry-After"));
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : delay * (attempt + 1)
          );
          token = await refresh();
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${verb} ${path}`, [token ?? ""]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < max) {
          await sleep(delay * (attempt + 1));
          token = await refresh();
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message, [token ?? ""]));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", abort);
      }
    }
    throw new Error(`Request failed: ${verb} ${path}`);
  }
}

/**
 * Create a single-flight token provider around an async token source.
 *
 * Concurrent callers await the same promise, so a burst of 429 responses can
 * never trigger parallel refreshes that invalidate each other's tokens. An
 * acquisition started before {@link TokenProvider.invalidate} can never
 * repopulate the cache afterwards: a generation counter discards its result.
 */
export function createTokenProvider(acquire: (signal?: AbortSignal) => Promise<string>): TokenProvider {
  let cached: string | undefined;
  let pending: Promise<string> | undefined;
  let generation = 0;
  return {
    getToken(signal?: AbortSignal): Promise<string> {
      if (cached !== undefined) {
        return Promise.resolve(cached);
      }
      if (pending === undefined) {
        const current = generation;
        const done = (): void => {
          if (current === generation) {
            pending = undefined;
          }
        };
        pending = acquire(signal).then(
          (token) => {
            done();
            if (current === generation) {
              cached = token;
            }
            return token;
          },
          (error: unknown) => {
            done();
            throw error;
          }
        );
      }
      return pending;
    },
    invalidate(): void {
      generation += 1;
      cached = undefined;
      pending = undefined;
    },
  };
}

const prototype = GraphClient.prototype as unknown as Record<string, Wrapper>;
for (const [id, , path, name, flags] of ROUTES) {
  prototype[name] = method(id, path, flags);
}

/** Convenience factory mirroring `new GraphClient(options)`. */
export function createClient(options: ClientOptions = {}): GraphClient {
  return new GraphClient(options);
}
export { redactSecrets } from "./guards.js";
