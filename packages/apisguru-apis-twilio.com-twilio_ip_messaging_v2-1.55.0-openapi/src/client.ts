/**
 * Zero-dependency TypeScript SDK for the Twilio IP Messaging REST API (v2, 1.55.0).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`. No runtime npm dependencies.
 *
 * The 54 OpenAPI operations live in one compact route table (`./endpoints`) and
 * the client methods are installed from that table at load time, so no
 * per-method boilerplate ships in the bundle. URL construction, retries,
 * timeouts, payload limits and the defensive guards come from the shared
 * `@factory/core` kit.
 */
import {
  ApiError,
  MAX_RESPONSE_BYTES,
  MAX_RESPONSE_DEPTH,
  PayloadTooLargeError,
  appendParams,
  buildEndpointUrl,
  dispatchRequest,
  encodePathSegment,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/engine";
import type {
  AuthToken,
  DispatchTarget,
  EngineConfig,
  FetchLike,
  ParamValue,
  PathParams,
  QueryValues,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/engine";
import {
  isPollutingKey,
  jsonDepth,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/guards";
import { webhookEnabledHeader } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/client-types";
import type { ClientConfig } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/client-types";
import type { IpMessagingApi } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_ip_messaging_v2-1.55.0-openapi/api";
import { SDK_ENDPOINTS, methodName, pathParamNames } from "./endpoints";
import type { EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS };
export type { EndpointSpec };
export {
  ApiError,
  MAX_RESPONSE_BYTES,
  MAX_RESPONSE_DEPTH,
  PayloadTooLargeError,
  appendParams,
  buildEndpointUrl,
  encodePathSegment,
  isPollutingKey,
  jsonDepth,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  webhookEnabledHeader,
};
export type { AuthToken, FetchLike, ParamValue, PathParams, QueryValues, RequestOptions };

/** Default API origin for the IP Messaging service. */
export const DEFAULT_BASE_URL = "https://ip-messaging.twilio.com";

/** Configuration for {@link IpMessagingClient}. */
export type IpMessagingClientConfig = ClientConfig;

/** Form body values, the same shape as query values. */
export type FormValues = QueryValues;

/** Client for the Twilio IP Messaging REST API. */
export class IpMessagingClient {
  readonly baseUrl: string;
  private readonly config: IpMessagingClientConfig;
  private tokenInFlight: Promise<string> | undefined;

  constructor(config: IpMessagingClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  /**
   * Resolve the auth token exactly once per refresh cycle: concurrent callers
   * share a single in-flight promise (single-flight token refresh mutex).
   */
  private resolveToken(): Promise<string> {
    const { authToken } = this.config;
    if (!authToken) return Promise.resolve("");
    if (typeof authToken === "string") return Promise.resolve(authToken);
    if (this.tokenInFlight) return this.tokenInFlight;
    const pending: Promise<string> = Promise.resolve()
      .then(() => authToken())
      .then(
        (token: string) => {
          this.tokenInFlight = undefined;
          return token;
        },
        (error: unknown) => {
          this.tokenInFlight = undefined;
          throw error;
        },
      );
    this.tokenInFlight = pending;
    return pending;
  }

  /** HTTP basic auth header, or undefined when no credentials are configured. */
  private async authHeader(): Promise<string | undefined> {
    const { accountSid } = this.config;
    if (!accountSid) return undefined;
    const token = await this.resolveToken();
    if (token.length === 0) return undefined;
    return `Basic ${btoa(`${accountSid}:${token}`)}`;
  }

  /** Normalised engine configuration for one call. */
  private engine(): EngineConfig {
    return {
      baseUrl: this.baseUrl,
      headers: this.config.headers ?? {},
      timeoutMs: this.config.timeoutMs ?? 15_000,
      maxRetries: Math.max(0, this.config.maxRetries ?? 2),
      baseDelayMs: Math.max(0, this.config.baseDelayMs ?? 50),
      maxDelayMs: Math.max(0, this.config.maxDelayMs ?? 2_000),
      maxResponseBytes: this.config.maxResponseBytes ?? MAX_RESPONSE_BYTES,
      fetch: this.config.fetch ?? globalThis.fetch,
      authHeader: () => this.authHeader(),
    };
  }

  /**
   * Execute a single OpenAPI operation with bounded retries, Retry-After aware
   * backoff, AbortController timeouts, response size/depth limits and
   * defensive JSON handling.
   */
  async request<T>(endpoint: DispatchTarget, options: RequestOptions = {}): Promise<T> {
    return dispatchRequest<T>(this.engine(), endpoint, options, redactSecrets);
  }
}

/** The runtime methods are installed from the route table (see below). */
export interface IpMessagingClient extends IpMessagingApi {}

/** Signature of an installed route-table method. */
type InstalledMethod = (this: IpMessagingClient, ...args: unknown[]) => Promise<unknown>;

const PROTO = IpMessagingClient.prototype as unknown as Record<string, InstalledMethod>;

/**
 * Install one SDK method per route-table row.
 *
 * The argument shape is derived from the row itself: path placeholders become
 * positional path parameters (in path order), `List*` operations take a query
 * object, `Create*`/`Update*` operations take a form body, and the final
 * argument is always the per-call {@link RequestOptions}.
 */
for (const spec of SDK_ENDPOINTS) {
  const keys = pathParamNames(spec.path);
  const verb = spec.operationId.charAt(0);
  const takesPayload = verb === "L" || verb === "C" || verb === "U";

  PROTO[methodName(spec.operationId)] = function (this: IpMessagingClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: PathParams = {};
    for (let i = 0; i < keys.length; i += 1) {
      pathParams[keys[i] as string] = args[i] as string;
    }
    const rest = keys.length + (takesPayload ? 1 : 0);
    const call = (args[rest] as RequestOptions | undefined) ?? {};
    const payload: RequestOptions =
      verb === "L"
        ? { query: (args[keys.length] ?? {}) as QueryValues }
        : takesPayload
          ? { form: args[keys.length] as QueryValues }
          : {};
    return this.request(spec, { ...call, ...payload, ...(keys.length > 0 ? { pathParams } : {}) });
  };
}

/** Create an {@link IpMessagingClient}. */
export function createClient(config: IpMessagingClientConfig = {}): IpMessagingClient {
  return new IpMessagingClient(config);
}
