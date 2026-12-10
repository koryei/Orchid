/**
 * Zero-dependency TypeScript SDK for the AWS Route 53 Recovery Cluster
 * (Routing Control) API, version 2019-12-02.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-route53-recovery-cluster-2019-12-02-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryParams } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link Route53RecoveryClusterClient}. */
export interface Route53RecoveryClusterClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class Route53RecoveryClusterApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "Route53RecoveryClusterApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_TARGET_PREFIX = "ToggleCustomerAPI";
export const DEFAULT_BASE_URL = `https://route53-recovery-cluster.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name, matching `^[A-Za-z0-9:.\/_-]*$` and 1-255 characters. */
export type Arn = string;
/** State of a routing control: traffic flows to a cell when `On`. */
export type RoutingControlState = "On" | "Off";
/** Name of a routing control, matching `^\S+$` and 1-64 characters. */
export type RoutingControlName = string;
/** Name of a control panel, matching `^\S+$` and 1-64 characters. */
export type ControlPanelName = string;
/** Opaque pagination token, 1-8096 characters. */
export type PageToken = string;
/** Maximum number of routing control objects returned by one call. */
export type MaxResults = number;

/** One routing control summary. */
export interface RoutingControl {
  ControlPanelArn?: Arn;
  ControlPanelName?: ControlPanelName;
  RoutingControlArn?: Arn;
  RoutingControlName?: RoutingControlName;
  RoutingControlState?: RoutingControlState;
}

/** One routing control state entry. */
export interface UpdateRoutingControlStateEntry {
  RoutingControlArn: Arn;
  RoutingControlState: RoutingControlState;
}

/** Set of routing control state entries. */
export type UpdateRoutingControlStateEntries = UpdateRoutingControlStateEntry[];

/** Request body of `GetRoutingControlState`. */
export interface GetRoutingControlStateRequest {
  RoutingControlArn: Arn;
}

/** Response of `GetRoutingControlState`. */
export interface GetRoutingControlStateResponse {
  RoutingControlArn: Arn;
  RoutingControlState: RoutingControlState;
  RoutingControlName?: RoutingControlName;
}

/** Request body of `ListRoutingControls`. */
export interface ListRoutingControlsRequest {
  ControlPanelArn?: Arn;
  NextToken?: PageToken;
  MaxResults?: MaxResults;
}

/** Input of {@link Route53RecoveryClusterClient.listRoutingControls}. */
export type ListRoutingControlsInput = ListRoutingControlsRequest;

/** Response of `ListRoutingControls`. */
export interface ListRoutingControlsResponse {
  RoutingControls: RoutingControl[];
  NextToken?: PageToken;
}

/** Request body of `UpdateRoutingControlState`. */
export interface UpdateRoutingControlStateRequest {
  RoutingControlArn: Arn;
  RoutingControlState: RoutingControlState;
  SafetyRulesToOverride?: Arn[];
}

/** Empty response of `UpdateRoutingControlState`. */
export interface UpdateRoutingControlStateResponse {}

/** Request body of `UpdateRoutingControlStates`. */
export interface UpdateRoutingControlStatesRequest {
  UpdateRoutingControlStateEntries: UpdateRoutingControlStateEntries;
  SafetyRulesToOverride?: Arn[];
}

/** Empty response of `UpdateRoutingControlStates`. */
export interface UpdateRoutingControlStatesResponse {}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/#X-Amz-Target=ToggleCustomerAPI.GetRoutingControlState",
    operationId: "GetRoutingControlState",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ToggleCustomerAPI.ListRoutingControls",
    operationId: "ListRoutingControls",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ToggleCustomerAPI.UpdateRoutingControlState",
    operationId: "UpdateRoutingControlState",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=ToggleCustomerAPI.UpdateRoutingControlStates",
    operationId: "UpdateRoutingControlStates",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Converts an OpenAPI path template into a wire path.
 *
 * The AWS JSON protocol documents its operations as `/#X-Amz-Target=...`; the
 * `#` is part of the request path, so it is percent-encoded instead of being
 * treated as a URL fragment.
 */
export function toWirePath(template: string): string {
  return template.replace(/#/g, "%23");
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS Route 53 Recovery Cluster routing control API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class Route53RecoveryClusterClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: Route53RecoveryClusterClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://route53-recovery-cluster.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(toWirePath(template), options.pathParams ?? {}), options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new Route53RecoveryClusterApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Route53RecoveryClusterApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Gets the state of a routing control: `On` or `Off`. */
  getRoutingControlState(
    input: GetRoutingControlStateRequest,
    options?: RequestOptions
  ): Promise<GetRoutingControlStateResponse> {
    return this.request(
      "POST",
      "GetRoutingControlState",
      "/#X-Amz-Target=ToggleCustomerAPI.GetRoutingControlState",
      { body: { ...input }, ...options }
    );
  }

  /** Lists routing control names, ARNs and states, optionally scoped to a control panel. */
  listRoutingControls(
    input: ListRoutingControlsInput = {},
    options?: RequestOptions
  ): Promise<ListRoutingControlsResponse> {
    const { MaxResults, NextToken, ...body } = input;
    return this.request(
      "POST",
      "ListRoutingControls",
      "/#X-Amz-Target=ToggleCustomerAPI.ListRoutingControls",
      { query: { MaxResults, NextToken }, body, ...options }
    );
  }

  /** Sets the state of one routing control to reroute traffic. */
  updateRoutingControlState(
    input: UpdateRoutingControlStateRequest,
    options?: RequestOptions
  ): Promise<UpdateRoutingControlStateResponse> {
    return this.request(
      "POST",
      "UpdateRoutingControlState",
      "/#X-Amz-Target=ToggleCustomerAPI.UpdateRoutingControlState",
      { body: { ...input }, ...options }
    );
  }

  /** Sets the state of multiple routing controls in one call. */
  updateRoutingControlStates(
    input: UpdateRoutingControlStatesRequest,
    options?: RequestOptions
  ): Promise<UpdateRoutingControlStatesResponse> {
    return this.request(
      "POST",
      "UpdateRoutingControlStates",
      "/#X-Amz-Target=ToggleCustomerAPI.UpdateRoutingControlStates",
      { body: { ...input }, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: Route53RecoveryClusterClientConfig = {}
): Route53RecoveryClusterClient {
  return new Route53RecoveryClusterClient(config);
}
