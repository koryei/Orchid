/**
 * Zero-dependency TypeScript SDK for the Amazon MQ API (2017-11-27).
 *
 * Every operation is described by one row of a compact route table
 * (`METHOD /path OperationId`) and dispatched through a single generic
 * request function, which uses only Web Standards: fetch, Headers,
 * AbortController and URL.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryValue } from "./url";
import { assertSafeStructure, sanitizeHeaders } from "./security";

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

/** Per-call options accepted by {@link MqClient.request}. */
export interface RequestOptions {
  /** Path parameters, keyed by their template name. */
  p?: Record<string, string>;
  /** Query parameters; arrays are repeated and empty values dropped. */
  q?: Record<string, QueryValue>;
  /** JSON request body. */
  b?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link MqClient}. */
export interface MqClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MqApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MqApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mq.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/**
 * Every (method, path) pair exposed by this SDK, derived from the route table.
 *
 * Paths are the literal keys of the OpenAPI document, including the
 * `#tagKeys` suffix the spec uses to distinguish the tag deletion operation.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = `POST /v1/brokers CreateBroker
GET /v1/brokers ListBrokers
POST /v1/configurations CreateConfiguration
GET /v1/configurations ListConfigurations
POST /v1/tags/{resource-arn} CreateTags
GET /v1/tags/{resource-arn} ListTags
POST /v1/brokers/{broker-id}/users/{username} CreateUser
DELETE /v1/brokers/{broker-id}/users/{username} DeleteUser
GET /v1/brokers/{broker-id}/users/{username} DescribeUser
PUT /v1/brokers/{broker-id}/users/{username} UpdateUser
DELETE /v1/brokers/{broker-id} DeleteBroker
GET /v1/brokers/{broker-id} DescribeBroker
PUT /v1/brokers/{broker-id} UpdateBroker
DELETE /v1/tags/{resource-arn}#tagKeys DeleteTags
GET /v1/broker-engine-types DescribeBrokerEngineTypes
GET /v1/broker-instance-options DescribeBrokerInstanceOptions
GET /v1/configurations/{configuration-id} DescribeConfiguration
PUT /v1/configurations/{configuration-id} UpdateConfiguration
GET /v1/configurations/{configuration-id}/revisions/{configuration-revision} DescribeConfigurationRevision
GET /v1/configurations/{configuration-id}/revisions ListConfigurationRevisions
GET /v1/brokers/{broker-id}/users ListUsers
POST /v1/brokers/{broker-id}/promote Promote
POST /v1/brokers/{broker-id}/reboot RebootBroker`
  .split("\n")
  .map((row) => {
    const [method, path, operationId] = row.split(" ");
    return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
  });

export type SdkEndpoint = EndpointSpec;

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

function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Client for the Amazon MQ API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so every operation stays a thin, table-driven call. Every outbound URL,
 * header and body is passed through the hardening helpers before it is sent.
 */
export class MqClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MqClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://mq.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = sanitizeHeaders({ Accept: "application/json", ...config.headers });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Calls one operation, addressed by its `METHOD /path` route key.
   *
   * Path parameters, query parameters and the JSON body are supplied through
   * one options bag, so the whole surface shares a single implementation.
   */
  async request<T = unknown>(op: string, options: RequestOptions = {}): Promise<T> {
    const at = op.indexOf(" ");
    const method = op.slice(0, at);
    const url = this.buildUrl(
      appendQuery(fillPath(op.slice(at + 1), options.p ?? {}), options.q ?? {})
    );
    const payload =
      options.b === undefined ? undefined : JSON.stringify(assertSafeStructure(options.b));
    const extra = sanitizeHeaders(options.headers ?? {});
    const external = options.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extra)) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new MqApiError(`HTTP ${response.status} for ${op}`, response.status, parsed);
      } catch (error) {
        if (error instanceof MqApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoff(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MqClientConfig = {}): MqClient {
  return new MqClient(config);
}
