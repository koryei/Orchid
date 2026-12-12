/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway API.
 *
 * Every operation is one row of the table in `./endpoints`; the typed methods
 * below are generated from it, so the runtime bundle stays tiny. Path
 * parameters, headers and bodies pass through the defensive primitives in
 * `./security` before they can reach the network.
 */

import { ENDPOINTS, SDK_ENDPOINTS, pathParams, type EndpointRow } from "./endpoints";
import { SingleFlightToken, assertSafePathParam, redactSecrets, sanitizeHeader, serializeBody } from "./security";
import type {
  ApplicationGateway,
  ApplicationGatewayAvailableSslOptions,
  ApplicationGatewayAvailableSslPredefinedPolicies,
  ApplicationGatewayAvailableWafRuleSetsResult,
  ApplicationGatewayBackendHealth,
  ApplicationGatewayListResult,
  ApplicationGatewaySslPredefinedPolicy,
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
  TagsObject,
} from "./types";

export { SDK_ENDPOINTS };
export type { EndpointSpec, FetchLike, QueryValue, RequestOptions } from "./types";

/** Typed surface of {@link OrchidClient}, generated from the endpoint table. */
export interface OrchidClient {
  listAvailableSslOptions(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<ApplicationGatewayAvailableSslOptions>;
  listAvailableSslPredefinedPolicies(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies>;
  getSslPredefinedPolicy(
    subscriptionId: string,
    predefinedPolicyName: string,
    options?: RequestOptions
  ): Promise<ApplicationGatewaySslPredefinedPolicy>;
  listAvailableWafRuleSets(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult>;
  listAllApplicationGateways(subscriptionId: string, options?: RequestOptions): Promise<ApplicationGatewayListResult>;
  listApplicationGateways(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ApplicationGatewayListResult>;
  getApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options?: RequestOptions
  ): Promise<ApplicationGateway>;
  createOrUpdateApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    body: ApplicationGateway,
    options?: RequestOptions
  ): Promise<ApplicationGateway>;
  updateApplicationGatewayTags(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<ApplicationGateway>;
  deleteApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options?: RequestOptions
  ): Promise<void>;
  backendHealth(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    expand?: string,
    options?: RequestOptions
  ): Promise<ApplicationGatewayBackendHealth>;
  startApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options?: RequestOptions
  ): Promise<void>;
  stopApplicationGateway(
    subscriptionId: string,
    resourceGroupName: string,
    applicationGatewayName: string,
    options?: RequestOptions
  ): Promise<void>;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const BASE = "https://management.azure.com";
const VERSION = "2018-08-01";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const PARAM = /\{([A-Za-z0-9_]+)\}/g;
const FORBIDDEN = new Set(["__proto__", "prototype", "constructor"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Substitute `{name}` placeholders after validating and encoding each value. */
function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(PARAM, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathParam(key, value));
  });
}

/** Typed client for the Azure Network Application Gateway API. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenSource: SingleFlightToken | null;
  private readonly staticToken: string | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? BASE).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const token = options.token;
    if (typeof token === "function") {
      this.tokenSource = new SingleFlightToken(token);
      this.staticToken = null;
    } else {
      this.tokenSource = null;
      this.staticToken = token ?? null;
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.keys(query)) {
      if (FORBIDDEN.has(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      const value = query[key];
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Perform one operation, retrying transient failures. */
  async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payload = serializeBody(body);
    const source = this.tokenSource;
    let token = source ? await source.current() : this.staticToken;
    let refreshed = false;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeader(name, value));
        }
        if (token !== null && token.length > 0) {
          headers.set("Authorization", sanitizeHeader("Authorization", `Bearer ${token.replace(/[\r\n]/g, "")}`));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && source !== null && !refreshed) {
          refreshed = true;
          token = await source.refreshIfStale(token ?? "");
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Bind one table row to a prototype method. */
function bind(row: EndpointRow): (this: OrchidClient, ...args: unknown[]) => Promise<unknown> {
  const names = pathParams(row.path);
  const extra = row.kind === "" ? 0 : 1;
  return async function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    const values: Record<string, string> = {};
    names.forEach((name, index) => {
      values[name] = String(args[index]);
    });
    const payload = extra === 1 ? args[names.length] : undefined;
    const options = args[names.length + extra] as RequestOptions | undefined;
    return this.request(
      row.method,
      fillPath(row.path, values),
      row.kind === "q" ? { $expand: payload as QueryValue } : {},
      row.kind === "b" ? payload : undefined,
      options ?? {}
    );
  };
}

const proto = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const row of ENDPOINTS) {
  proto[row.alias] = bind(row);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
