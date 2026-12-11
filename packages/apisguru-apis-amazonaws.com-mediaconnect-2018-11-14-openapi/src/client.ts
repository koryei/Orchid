/**
 * Zero-dependency TypeScript SDK for the AWS Elemental MediaConnect API
 * (2018-11-14).
 *
 * Table-driven by design: one compact row per OpenAPI operation plus a single
 * generic transport. Uses only Web Standards (fetch, URL, URLSearchParams,
 * Headers, AbortController).
 */
import { appendQuery, fillPath, isMissingQueryValue, resolveSameOrigin, splitTemplate } from "./url";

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

/** Alias kept for consumers that prefer the `Sdk` prefix. */
export type SdkEndpoint = EndpointSpec;

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link MediaConnectClient}. */
export interface MediaConnectClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MediaConnectApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MediaConnectApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mediaconnect.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Input keys that travel as query parameters rather than path or body. */
const QUERY_KEYS = new Set([
  "maxResults",
  "nextToken",
  "MaxResults",
  "NextToken",
  "filterArn",
  "force",
  "tagKeys",
]);

/** Amazon resource name of a MediaConnect resource. */
export type Arn = string;

/** Common pagination query parameters used by every list operation. */
export interface PaginationQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

type MethodOf<R extends string> = R extends `${infer M} ${string} ${string}` ? M : never;
type IdOf<R extends string> = R extends `${string} ${string} ${infer I}` ? I : never;

/**
 * Every operation as one compact row: `METHOD /path/{param} OperationId`.
 * Adding an operation here is all it takes to expose it in the SDK, the
 * {@link SDK_ENDPOINTS} manifest and the MCP server.
 */
export const OPS = [
  "POST /v1/bridges/{bridgeArn}/outputs AddBridgeOutputs",
  "POST /v1/bridges/{bridgeArn}/sources AddBridgeSources",
  "POST /v1/flows/{flowArn}/mediaStreams AddFlowMediaStreams",
  "POST /v1/flows/{flowArn}/outputs AddFlowOutputs",
  "POST /v1/flows/{flowArn}/source AddFlowSources",
  "POST /v1/flows/{flowArn}/vpcInterfaces AddFlowVpcInterfaces",
  "POST /v1/bridges CreateBridge",
  "GET /v1/bridges ListBridges",
  "POST /v1/flows CreateFlow",
  "GET /v1/flows ListFlows",
  "POST /v1/gateways CreateGateway",
  "GET /v1/gateways ListGateways",
  "DELETE /v1/bridges/{bridgeArn} DeleteBridge",
  "GET /v1/bridges/{bridgeArn} DescribeBridge",
  "PUT /v1/bridges/{bridgeArn} UpdateBridge",
  "DELETE /v1/flows/{flowArn} DeleteFlow",
  "GET /v1/flows/{flowArn} DescribeFlow",
  "PUT /v1/flows/{flowArn} UpdateFlow",
  "DELETE /v1/gateways/{gatewayArn} DeleteGateway",
  "GET /v1/gateways/{gatewayArn} DescribeGateway",
  "DELETE /v1/gateway-instances/{gatewayInstanceArn} DeregisterGatewayInstance",
  "GET /v1/gateway-instances/{gatewayInstanceArn} DescribeGatewayInstance",
  "PUT /v1/gateway-instances/{gatewayInstanceArn} UpdateGatewayInstance",
  "GET /v1/offerings/{offeringArn} DescribeOffering",
  "POST /v1/offerings/{offeringArn} PurchaseOffering",
  "GET /v1/reservations/{reservationArn} DescribeReservation",
  "POST /v1/flows/{flowArn}/entitlements GrantFlowEntitlements",
  "GET /v1/entitlements ListEntitlements",
  "GET /v1/gateway-instances ListGatewayInstances",
  "GET /v1/offerings ListOfferings",
  "GET /v1/reservations ListReservations",
  "GET /tags/{resourceArn} ListTagsForResource",
  "POST /tags/{resourceArn} TagResource",
  "DELETE /v1/bridges/{bridgeArn}/outputs/{outputName} RemoveBridgeOutput",
  "PUT /v1/bridges/{bridgeArn}/outputs/{outputName} UpdateBridgeOutput",
  "DELETE /v1/bridges/{bridgeArn}/sources/{sourceName} RemoveBridgeSource",
  "PUT /v1/bridges/{bridgeArn}/sources/{sourceName} UpdateBridgeSource",
  "DELETE /v1/flows/{flowArn}/mediaStreams/{mediaStreamName} RemoveFlowMediaStream",
  "PUT /v1/flows/{flowArn}/mediaStreams/{mediaStreamName} UpdateFlowMediaStream",
  "DELETE /v1/flows/{flowArn}/outputs/{outputArn} RemoveFlowOutput",
  "PUT /v1/flows/{flowArn}/outputs/{outputArn} UpdateFlowOutput",
  "DELETE /v1/flows/{flowArn}/source/{sourceArn} RemoveFlowSource",
  "PUT /v1/flows/{flowArn}/source/{sourceArn} UpdateFlowSource",
  "DELETE /v1/flows/{flowArn}/vpcInterfaces/{vpcInterfaceName} RemoveFlowVpcInterface",
  "DELETE /v1/flows/{flowArn}/entitlements/{entitlementArn} RevokeFlowEntitlement",
  "PUT /v1/flows/{flowArn}/entitlements/{entitlementArn} UpdateFlowEntitlement",
  "POST /v1/flows/start/{flowArn} StartFlow",
  "POST /v1/flows/stop/{flowArn} StopFlow",
  "DELETE /tags/{resourceArn}#tagKeys UntagResource",
  "PUT /v1/bridges/{bridgeArn}/state UpdateBridgeState",
] as const;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((row) => {
  const [method, path, operationId] = row.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});

/** Method names derived from each operation id (lowercase first letter). */
type OpName = Uncapitalize<IdOf<(typeof OPS)[number]>>;

/** Generated per-operation method surface. */
export type Api = {
  [K in OpName]: (input?: JsonObject, options?: RequestOptions) => Promise<JsonObject>;
};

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
 * Client for the AWS Elemental MediaConnect API.
 *
 * Every operation method is generated from {@link OPS}; transport concerns
 * (origin locking, timeouts, abort signals, retry with backoff) live in one
 * place.
 */
export interface MediaConnectClient extends Api {
  buildUrl(path: string, query?: object): string;
}

export class MediaConnectClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MediaConnectClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://mediaconnect.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    const target = this as unknown as Record<
      string,
      (input?: JsonObject, options?: RequestOptions) => Promise<JsonObject>
    >;
    for (const op of SDK_ENDPOINTS) {
      target[op.operationId.charAt(0).toLowerCase() + op.operationId.slice(1)] = (
        input,
        options
      ) => this.send(op, input ?? {}, options);
    }
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: object): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async send(
    op: EndpointSpec,
    input: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const parts = splitTemplate(op.path);
    const names = [...parts.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
    const pathParams: Record<string, string | number | boolean | undefined> = {};
    const query: Record<string, unknown> = {};
    const rest: JsonObject = {};
    for (const [key, value] of Object.entries(input)) {
      if (names.includes(key)) {
        pathParams[key] = value as string | number | boolean | undefined;
      } else if (QUERY_KEYS.has(key)) {
        query[key] = value;
      } else {
        rest[key] = value;
      }
    }
    for (const key of parts.fragmentKeys) {
      if (isMissingQueryValue(query[key])) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    let body: JsonObject | undefined;
    if (Object.keys(rest).length > 0) {
      if (op.method === "GET" || op.method === "DELETE") {
        Object.assign(query, rest);
      } else if ("body" in rest && Object.keys(rest).length === 1) {
        body = rest.body as JsonObject;
      } else {
        body = rest;
      }
    }
    const url = this.buildUrl(fillPath(parts.path, pathParams), query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: op.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return (parsed ?? {}) as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MediaConnectApiError(
          `HTTP ${response.status} for ${op.operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MediaConnectApiError) {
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
}

/** Creates a client with the given configuration. */
export function createClient(config: MediaConnectClientConfig = {}): MediaConnectClient {
  return new MediaConnectClient(config);
}
