/**
 * Zero-dependency TypeScript SDK for the AWS EC2 Instance Connect API
 * (2018-04-02).
 *
 * The whole surface is described by one compact route table: each row is
 * `METHOD /path operationId`. The OpenAPI document expresses the two JSON-1.1
 * operations as `POST /#X-Amz-Target=<Service>.<Action>`, so the fragment is
 * turned into the required `X-Amz-Target` header instead of a query string.
 * Method names, SDK_ENDPOINTS and request paths are all derived from those
 * rows, so one operation costs one short string instead of a method body.
 * Interfaces are type-only and vanish from the emitted bundle.
 *
 * Transport uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. URL hardening lives in ./url, input hardening in ./guard and
 * single-flight token refresh in ./auth.
 */
import { TokenProvider } from "./auth";
import { assertBodySize, assertPlainJson, assertSafeHeader, dropPollutionKeys } from "./guard";
import {
  appendQuery,
  fillPath,
  resolveSameOrigin,
  splitTemplate,
  targetHeader,
  type QueryParams,
} from "./url";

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

/** Configuration for {@link Ec2InstanceConnectClient}. */
export interface Ec2InstanceConnectClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Bearer token source; concurrent requests share one single-flight refresh. */
  authorization?: TokenProvider;
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_SERVICE = "ec2-instance-connect";
export const DEFAULT_BASE_URL = `https://${DEFAULT_SERVICE}.${DEFAULT_REGION}.amazonaws.com`;

/** Service endpoint for `region`. */
function endpoint(region: string): string {
  return `https://${DEFAULT_SERVICE}.${region}.amazonaws.com`;
}

/** Identifier of an EC2 instance, e.g. `i-1234567890abcdef0`. */
export type InstanceId = string;
/** OS user on the instance that will authenticate with the pushed key. */
export type InstanceOSUser = string;
/** OpenSSH public key material. */
export type SSHPublicKey = string;
/** Availability zone of the instance, e.g. `us-east-1a`. */
export type AvailabilityZone = string;
/** Serial port of the instance; only port 0 is supported. */
export type SerialPort = number;
/** Identifier of the request, echoed back for AWS Support. */
export type RequestId = string;
/** Whether the request succeeded. */
export type Success = boolean;

/** Request body of `SendSSHPublicKey`. */
export interface SendSSHPublicKeyRequest {
  InstanceId: InstanceId;
  InstanceOSUser: InstanceOSUser;
  SSHPublicKey: SSHPublicKey;
  AvailabilityZone?: AvailabilityZone;
}

/** Request body of `SendSerialConsoleSSHPublicKey`. */
export interface SendSerialConsoleSSHPublicKeyRequest {
  InstanceId: InstanceId;
  SSHPublicKey: SSHPublicKey;
  SerialPort?: SerialPort;
}

/** Response of `SendSSHPublicKey`. */
export interface SendSSHPublicKeyResponse {
  RequestId?: RequestId;
  Success?: Success;
}

/** Response of `SendSerialConsoleSSHPublicKey`. */
export interface SendSerialConsoleSSHPublicKeyResponse {
  RequestId?: RequestId;
  Success?: Success;
}

/** One resolved row of the route table. */
interface Route {
  readonly m: string;
  readonly p: string;
  readonly id: string;
  readonly f: readonly string[];
  readonly h: Readonly<Record<string, string>>;
}

/**
 * The route table: `METHOD /path operationId`.
 *
 * The path keeps the OpenAPI fragment so {@link SDK_ENDPOINTS} matches the
 * document byte for byte; {@link splitTemplate} strips it from the HTTP request
 * and {@link targetHeader} turns it into the `X-Amz-Target` header.
 */
const ROUTE_ROWS: readonly string[] = [
  "POST /#X-Amz-Target=AWSEC2InstanceConnectService.SendSSHPublicKey SendSSHPublicKey",
  "POST /#X-Amz-Target=AWSEC2InstanceConnectService.SendSerialConsoleSSHPublicKey SendSerialConsoleSSHPublicKey",
];

const ROUTE_LIST: readonly Route[] = ROUTE_ROWS.map((row) => {
  const first = row.indexOf(" ");
  const last = row.lastIndexOf(" ");
  const raw = row.slice(first + 1, last);
  return {
    m: row.slice(0, first),
    p: raw,
    id: row.slice(last + 1),
    f: splitTemplate(raw).fragmentKeys,
    h: targetHeader(raw),
  };
});

const BY_ID = new Map<string, Route>(ROUTE_LIST.map((route) => [route.id, route]));

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_LIST.map((route) => ({
  method: route.m,
  path: route.p,
  operationId: route.id,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** One call described by an operation id plus its parameters. */
export interface Call {
  readonly op: string;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

/** Query parameters of this API, which documents none. */
const QUERY_KEYS = "";

/** Status codes worth retrying. */
const RETRYABLE = [429, 500, 502, 503, 504];

/** Error thrown for every non-2xx response. */
export class Ec2InstanceConnectApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "Ec2InstanceConnectApiError";
    this.status = status;
    this.body = body;
  }
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    dropPollutionKeys(parsed);
    return parsed;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

interface SplitCall {
  readonly route: Route;
  readonly pathParams: Record<string, string | number | boolean>;
  readonly query: QueryParams;
  readonly body: JsonObject | undefined;
}

/** Splits the flat parameters of `call` into path, query and body values. */
function splitCall(call: Call): SplitCall {
  const route = BY_ID.get(call.op);
  if (route === undefined) {
    throw new Error(`Unknown operation: ${call.op}`);
  }
  const pathNames = new Set([...route.p.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? ""));
  const pathParams: Record<string, string | number | boolean> = {};
  const query: QueryParams = {};
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(call as unknown as Record<string, unknown>)) {
    if (key === "op" || key === "headers" || key === "signal") {
      continue;
    }
    if (pathNames.has(key)) {
      pathParams[key] = value as string | number | boolean;
    } else if (route.f.includes(key) || QUERY_KEYS.includes(key)) {
      query[key] = value as QueryParams[string];
    } else {
      body[key] = value;
    }
  }
  return { route, pathParams, query, body: Object.keys(body).length === 0 ? undefined : body };
}

/**
 * Client for the AWS EC2 Instance Connect API.
 *
 * Every operation goes through {@link call}, which resolves the route table
 * row, splits path/query/body parameters and applies the shared transport
 * (origin locking, header and body sanitising, timeouts, abort signals, retry
 * with backoff, single-flight token refresh).
 */
export class Ec2InstanceConnectClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly authorization: TokenProvider | undefined;

  constructor(config: Ec2InstanceConnectClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? endpoint(config.region ?? DEFAULT_REGION)).replace(
      /\/+$/,
      ""
    );
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(name, value);
    }
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.authorization = config.authorization;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /** Pushes an SSH public key to an instance for one OS user (60 second TTL). */
  sendSSHPublicKey(
    input: SendSSHPublicKeyRequest,
    options?: RequestOptions
  ): Promise<SendSSHPublicKeyResponse> {
    return this.call<SendSSHPublicKeyResponse>({
      op: "SendSSHPublicKey",
      ...input,
      ...options,
    });
  }

  /** Pushes an SSH public key for an EC2 serial console session (60 second TTL). */
  sendSerialConsoleSSHPublicKey(
    input: SendSerialConsoleSSHPublicKeyRequest,
    options?: RequestOptions
  ): Promise<SendSerialConsoleSSHPublicKeyResponse> {
    return this.call<SendSerialConsoleSSHPublicKeyResponse>({
      op: "SendSerialConsoleSSHPublicKey",
      ...input,
      ...options,
    });
  }

  /** Executes one operation described by `call`. */
  async call<T = unknown>(call: Call): Promise<T> {
    const { route, pathParams, query, body } = splitCall(call);
    const parts = splitTemplate(route.p);
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, pathParams), query);
    if (body !== undefined) {
      assertPlainJson(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      assertBodySize(payload);
    }
    const external = call.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [name, value] of Object.entries(route.h)) {
          assertSafeHeader(name, value);
          headers.set(name, value);
        }
        if (this.authorization !== undefined) {
          const token = await this.authorization.getToken();
          assertSafeHeader("Authorization", token);
          headers.set("Authorization", `Bearer ${token}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: route.m,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new Ec2InstanceConnectApiError(
          `HTTP ${response.status} for ${route.id}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof Ec2InstanceConnectApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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
export function createClient(
  config: Ec2InstanceConnectClientConfig = {}
): Ec2InstanceConnectClient {
  return new Ec2InstanceConnectClient(config);
}
