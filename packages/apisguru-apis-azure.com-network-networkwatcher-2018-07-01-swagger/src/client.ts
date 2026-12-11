/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact route table ({@link ENDPOINTS}) and is
 * dispatched through one generic request function, which keeps the bundle small
 * while covering 100% of the OpenAPI document.
 */
import {
  assertSafeBaseUrl,
  assertSafePath,
  fillPath,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQuery,
  serializeBody,
} from "./security";
import { ENDPOINTS, pathParams, splitRoute, type EndpointSpec } from "./endpoints";

export type { EndpointSpec };
export { ENDPOINTS, ROUTES } from "./endpoints";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload returned by the service. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Resource tags map. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: ResourceTags;
}

/** Network watcher properties. */
export interface NetworkWatcherProperties {
  readonly provisioningState?: string;
}

/** A network watcher resource. */
export interface NetworkWatcher extends AzureResource {
  readonly properties?: NetworkWatcherProperties;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** The error object returned by Azure. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
  };
}

/** Connection monitor properties. */
export interface ConnectionMonitorResultProperties {
  readonly autoStart?: boolean;
  readonly monitoringStatus?: string;
  readonly provisioningState?: string;
  readonly startTime?: string;
  readonly source?: { readonly resourceId?: string; readonly port?: number };
  readonly destination?: { readonly address?: string; readonly port?: number; readonly resourceId?: string };
}

/** Information about the connection monitor. */
export interface ConnectionMonitorResult extends AzureResource {
  readonly properties?: ConnectionMonitorResultProperties;
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly ConnectionMonitorResult[];
}

/** Snapshot of connection states. */
export interface ConnectionMonitorQueryResult {
  readonly sourceStatus?: string;
  readonly states?: readonly JsonValue[];
}

/** Information about a packet capture session. */
export interface PacketCaptureResult extends AzureResource {
  readonly properties?: {
    readonly provisioningState?: string;
    readonly target?: string;
    readonly timeLimitInSeconds?: number;
    readonly totalBytesPerSession?: number;
    readonly bytesToCapturePerPacket?: number;
  };
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly id?: string;
  readonly name?: string;
  readonly captureStartTime?: string;
  readonly packetCaptureStatus?: string;
  readonly stopReason?: string;
  readonly packetCaptureError?: readonly string[];
}

/** List of available countries with details. */
export interface AvailableProvidersList {
  readonly countries?: readonly JsonValue[];
}

/** Azure reachability report details. */
export interface AzureReachabilityReport {
  readonly aggregationLevel?: string;
  readonly providerLocation?: JsonValue;
  readonly reachabilityReport?: readonly JsonValue[];
}

/** Information on flow log and traffic analytics configuration. */
export interface FlowLogInformation {
  readonly targetResourceId?: string;
  readonly properties?: JsonValue;
  readonly flowAnalyticsConfiguration?: JsonValue;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly avgLatencyInMs?: number;
  readonly connectionStatus?: string;
  readonly hops?: readonly JsonValue[];
  readonly maxLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly probesFailed?: number;
  readonly probesSent?: number;
}

/** Results of IP flow verification. */
export interface VerificationIPFlowResult {
  readonly access?: string;
  readonly ruleName?: string;
}

/** Results of network configuration diagnostic. */
export interface NetworkConfigurationDiagnosticResponse {
  readonly results?: readonly JsonValue[];
}

/** Information about the next hop. */
export interface NextHopResult {
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: string;
  readonly routeTableId?: string;
}

/** Troubleshooting information. */
export interface TroubleshootingResult {
  readonly code?: string;
  readonly endTime?: string;
  readonly startTime?: string;
  readonly results?: readonly JsonValue[];
}

/** Security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly JsonValue[];
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly id?: string;
  readonly createdDateTime?: string;
  readonly lastModified?: string;
  readonly resources?: readonly JsonValue[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default 2018-07-01). */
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
  /** Aborts the request when triggered. */
  signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  apiVersion?: string;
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

/** Positional argument list: one value per path placeholder, then the body. */
export type CallArgs = readonly unknown[];

const RETRYABLE = /^(429|502|503|504)$/;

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
 * Typed client for the Azure Network Watcher API.
 *
 * Every operation is reachable generically through {@link call} (keyed by the
 * documented `operationId`) or through {@link invoke} with a `"METHOD path"` row.
 *
 * @example
 * const client = new OrchidClient({ token });
 * const watchers = await client.call("NetworkWatchers_ListAll", [subscriptionId]);
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? "https://management.azure.com").toString();
    this.apiVersion = options.apiVersion ?? "2018-07-01";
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
    assertSafePath(path);
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL are not allowed");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch");
    }
    for (const [key, value] of sanitizeQuery({ ...(query ?? {}) })) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /**
   * Refresh the bearer token at most once for concurrent callers.
   *
   * Concurrent requests share the single in-flight refresh promise, so a burst
   * of 401 responses can never start a refresh stampede or observe a
   * half-written token.
   */
  refreshToken(source: () => Promise<string>): Promise<string> {
    if (this.refreshInFlight === null) {
      this.refreshInFlight = source()
        .then((value: string) => {
          const next = sanitizeHeaderValue(value);
          if (next.length > 8_192) {
            throw new Error("Refreshed token is too long");
          }
          this.token = next;
          return next;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  /**
   * Invoke one operation.
   *
   * `args` is positional: one value per path placeholder of the template (in
   * order), followed by the request body when the operation takes one.
   */
  invoke<T = unknown>(row: string, args: CallArgs = [], options: RequestOptions = {}): Promise<T> {
    const { method, path } = splitRoute(row);
    return this.dispatch<T>(method, path, args, options);
  }

  /** Invoke one operation by its documented `operationId`. */
  call<T = unknown>(operationId: string, args: CallArgs = [], options: RequestOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (endpoint === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    return this.dispatch<T>(endpoint.method, endpoint.path, args, options);
  }

  private dispatch<T>(method: string, template: string, args: CallArgs, options: RequestOptions): Promise<T> {
    const names = pathParams(template);
    const params: Record<string, string> = {};
    for (let index = 0; index < names.length; index += 1) {
      const name = names[index];
      const value = args[index];
      if (name !== undefined) {
        params[name] = typeof value === "string" ? value : value === undefined ? "" : String(value);
      }
    }
    const body = args.length > names.length ? args[names.length] : undefined;
    return this.request<T>(method, template, params, body, options);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const payload = serializeBody(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.test(String(response.status)) && attempt < this.maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw new ApiError(redactSecrets(error.message, [this.token]), error.status, error.body);
        }
        const message = error instanceof Error ? redactSecrets(error.message, [this.token]) : "Unknown request failure";
        if (attempt >= this.maxRetries) {
          throw new Error(message);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
