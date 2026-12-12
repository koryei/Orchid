/**
 * Zero-dependency TypeScript SDK for the Amazon Elastic Container Service API
 * (`apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi`).
 *
 * Every operation is an AWS JSON 1.1 protocol `POST` against a target path of the
 * form `/#X-Amz-Target=AmazonEC2ContainerServiceV20141113.<OperationId>`; the
 * operation is additionally carried in the `X-Amz-Target` header.
 *
 * The transport lives in `transport.ts`, the operation table in
 * `operations.ts` and the typed method surface in `methods.ts`, so this module
 * is only option handling plus the generated dispatcher. Pure Web Standards
 * only: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SingleFlightTokenProvider } from "./auth";
import type { OperationMethods } from "./methods";
import { API_VERSION, OPERATION_IDS, SDK_ENDPOINTS, TARGET_PREFIX, methodName } from "./operations";
import type { EndpointSpec, OperationId } from "./operations";
import {
  ApiError,
  DEFAULT_DELAY_MS,
  DEFAULT_RETRIES,
  DEFAULT_TIMEOUT_MS,
  buildUrl,
  executeRequest,
  parseRetryAfter,
} from "./transport";
import type { ClientOptions, FetchLike, QueryValue, RequestOptions } from "./types";

export { API_VERSION, OPERATION_IDS, SDK_ENDPOINTS, TARGET_PREFIX };
export type { EndpointSpec, OperationId, OperationMethods };
export { ApiError, parseRetryAfter };
export type { ClientOptions, FetchLike, QueryValue, RequestOptions };

/** Transport surface of the ECS client. */
class EcsClientBase {
  readonly baseUrl: string;
  readonly region: string;
  private readonly base: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: SingleFlightTokenProvider | null;

  constructor(o: ClientOptions = {}) {
    this.region = o.region ?? "us-east-1";
    this.baseUrl = o.baseUrl ?? `https://ecs.${this.region}.amazonaws.com`;
    this.base = o.headers ?? {};
    this.timeout = o.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.retries = o.maxRetries ?? DEFAULT_RETRIES;
    this.delay = o.baseDelayMs ?? DEFAULT_DELAY_MS;
    this.fetchFn = o.fetch ?? globalThis.fetch;
    this.tokenProvider = o.refreshToken ? new SingleFlightTokenProvider(o.refreshToken) : null;
  }

  /** Credential provider used for single-flight session token refresh, if any. */
  get tokens(): SingleFlightTokenProvider | null {
    return this.tokenProvider;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    return buildUrl(this.baseUrl, path, query);
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  request<TOut = Record<string, unknown>>(
    operationId: OperationId,
    body: unknown = {},
    o: RequestOptions = {},
    query?: Readonly<Record<string, QueryValue>>
  ): Promise<TOut> {
    return executeRequest<TOut>({
      baseUrl: this.baseUrl,
      operationId,
      targetPrefix: TARGET_PREFIX,
      body,
      headers: { ...this.base, ...(o.headers ?? {}) },
      query,
      signal: o.signal,
      timeoutMs: this.timeout,
      maxRetries: this.retries,
      baseDelayMs: this.delay,
      fetchFn: this.fetchFn,
      tokenProvider: this.tokenProvider,
    });
  }
}

/**
 * Typed client for the Amazon ECS API.
 *
 * Every operation of the API is available both through the generic
 * {@link EcsClient.request} dispatcher and as a camel-cased convenience method
 * (see {@link OperationMethods}).
 *
 * @example
 * const client = new EcsClient({ region: "eu-west-1" });
 * const { clusters } = await client.describeClusters({ clusters: ["default"] });
 */
export interface EcsClient extends EcsClientBase, OperationMethods {}

/** Constructor shape of {@link EcsClient}. */
export interface EcsClientConstructor {
  new (o?: ClientOptions): EcsClient;
  readonly prototype: EcsClientBase;
}

/**
 * Install one camel-cased convenience method per operation.
 *
 * `maxResults`/`nextToken` are mirrored into the query string, matching how the
 * ECS JSON protocol accepts pagination.
 */
const proto = EcsClientBase.prototype as unknown as Record<string, unknown>;
for (const operationId of OPERATION_IDS) {
  proto[methodName(operationId)] = function (
    this: EcsClientBase,
    input: Record<string, unknown> = {},
    o: RequestOptions = {}
  ): Promise<unknown> {
    const query: Record<string, QueryValue> = {};
    for (const key of ["maxResults", "nextToken"]) {
      const value = input[key];
      if (typeof value === "string" || typeof value === "number") {
        query[key] = value;
      }
    }
    return this.request(operationId, input, o, query);
  };
}

/** Client class: the transport plus the generated convenience methods. */
export const EcsClient: EcsClientConstructor = EcsClientBase as unknown as EcsClientConstructor;

/** Convenience factory mirroring `new EcsClient(options)`. */
export function createClient(o: ClientOptions = {}): EcsClient {
  return new EcsClient(o);
}
