/**
 * Client implementation: retries, timeouts, auth refresh and generic dispatch.
 */
import {
  ApiError,
  buildUrl,
  pathParamNames,
  safeHeaders,
  type ClientConfig,
  type FetchLike,
  type HttpMethod,
  type OperationSpec,
  type RequestOptions,
} from "./core.js";
import { ALL_OPERATIONS, getOperation } from "./endpoints/operations.js";
import { SDK_METHODS, type SdkMethods } from "./endpoints/methods.js";
import { SingleFlight } from "./single-flight.js";
import { assertBounded, assertSafeHeader, safeError } from "./security.js";

const DEFAULT_BASE_URL = "https://rest.rgd.mcw.edu/rgdws";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function coerce(spec: OperationSpec, name: string, value: unknown): string {
  const asInt = spec.ints?.split(",").includes(name) ?? false;
  if (asInt) {
    const num = typeof value === "number" ? value : Number(value);
    if (!Number.isInteger(num)) throw new Error(`Parameter ${name} must be an integer`);
    return String(num);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value === undefined || value === null) throw new Error(`Missing parameter: ${name}`);
  return String(value);
}

/** Extra configuration for credential-aware clients. */
export interface AuthConfig {
  /** Supplies a bearer token; concurrent calls share one refresh. */
  readonly tokenProvider?: () => Promise<string>;
}

export interface RgdClientOptions extends ClientConfig, AuthConfig {}

/** Shape shared by the client and its bound methods. */
export interface DispatcherShape {
  request<T = unknown>(method: HttpMethod, pathTemplate: string, options?: RequestOptions): Promise<T>;
}

/** RGD REST client: one bound method per OpenAPI operation plus generic dispatch. */
class RgdClientBase implements DispatcherShape {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly tokenFlight = new SingleFlight<string>();

  constructor(config: RgdClientOptions = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.tokenProvider = config.tokenProvider;
    this.defaultHeaders = { Accept: "application/json", ...safeHeaders(config.headers ?? {}) };
  }

  /** Resolves the bearer token through a single-flight guard. */
  private async authHeaders(): Promise<{ [key: string]: string }> {
    const provider = this.tokenProvider;
    if (!provider) return {};
    const token = await this.tokenFlight.run(provider);
    return { Authorization: `Bearer ${assertSafeHeader("Authorization", token)}` };
  }

  private async send(spec: OperationSpec, options?: RequestOptions): Promise<unknown> {
    const pathParams: { [key: string]: string } = {};
    for (const name of pathParamNames(spec.path)) {
      pathParams[name] = coerce(spec, name, options?.params?.[name]);
    }
    const url = buildUrl(this.baseUrl, spec.path, pathParams, options?.query);
    if (options?.body !== undefined) assertBounded(options.body);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(safeHeaders(options?.headers ?? {}))) {
        headers.set(key, value);
      }
      for (const [key, value] of Object.entries(await this.authHeaders())) {
        headers.set(key, value);
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const external = options?.signal;
      if (external) {
        if (external.aborted) controller.abort();
        else external.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method: spec.method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`RGD request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) {
          const message = error instanceof Error ? error.message : "request failed";
          throw safeError(`RGD request failed: ${message}`);
        }
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Dispatches an arbitrary operation described by its `(method, path)` pair. */
  async request<T = unknown>(method: HttpMethod, pathTemplate: string, options?: RequestOptions): Promise<T> {
    const spec = getOperation(method, pathTemplate);
    if (!spec) throw new Error(`Unknown operation: ${method} ${pathTemplate}`);
    return (await this.send(spec, options)) as T;
  }

  /** Invokes an operation by its OpenAPI `operationId`. */
  async callOperation<T = unknown>(operationId: string, options?: RequestOptions): Promise<T> {
    const spec = ALL_OPERATIONS.find((entry) => entry.operationId === operationId);
    if (!spec) throw new Error(`Unknown operationId: ${operationId}`);
    return (await this.send(spec, options)) as T;
  }
}

for (const [name, method] of Object.entries(SDK_METHODS)) {
  Object.defineProperty(RgdClientBase.prototype, name, {
    value: method,
    enumerable: false,
    writable: true,
    configurable: true,
  });
}

/** Constructor surface of the client, including every bound SDK method. */
export interface RgdClientConstructor {
  new (config?: RgdClientOptions): RgdClient;
}

/** Fully typed RGD client. */
export type RgdClient = RgdClientBase & SdkMethods;

export const RgdClient: RgdClientConstructor = RgdClientBase as unknown as RgdClientConstructor;

/** Creates an {@link RgdClient}. */
export function createClient(config: RgdClientOptions = {}): RgdClient {
  return new RgdClient(config);
}
