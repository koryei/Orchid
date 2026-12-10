/**
 * Zero-dependency TypeScript SDK for Elastic Load Balancing v2 (2015-12-01).
 *
 * The OpenAPI document describes every operation twice, once as `GET` and once
 * as `POST` on the same `/#Action=<Operation>` path. Both variants are declared
 * in {@link SDK_ENDPOINTS} and dispatched by {@link ElbClient.call}.
 *
 * Only Web Standards are used: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. There are no runtime dependencies.
 */

/** API version of every request sent by this SDK. */
export const API_VERSION = "2015-12-01";

/** Region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://elasticloadbalancing.${DEFAULT_REGION}.amazonaws.com`;

/** Human readable service name from the OpenAPI document. */
export const SERVICE_NAME = "Elastic Load Balancing";

/** HTTP verbs the specification defines for each operation. */
export const HTTP_METHODS = ["GET", "POST"] as const;

/** One of the HTTP verbs supported by the service. */
export type HttpMethod = (typeof HTTP_METHODS)[number];

/** A JSON-like object of unknown values. */
export interface JsonObject {
  [key: string]: unknown;
}

/** A primitive parameter value. */
export type ScalarValue = string | number | boolean;

/**
 * Any value accepted by a request parameter: scalars, lists (serialized as
 * `Name.member.N`) and nested structures (serialized as `Name.Key`).
 */
export type ParamValue =
  | ScalarValue
  | null
  | undefined
  | readonly ParamValue[]
  | { readonly [key: string]: ParamValue };

/** Free-form parameter bag accepted by every operation. */
export interface ElbRequest {
  readonly [param: string]: ParamValue;
  Marker?: string;
  PageSize?: number;
  Names?: readonly string[];
  LoadBalancerArn?: string;
  LoadBalancerArns?: readonly string[];
  ListenerArn?: string;
  ListenerArns?: readonly string[];
  RuleArn?: string;
  TargetGroupArn?: string;
  TargetGroupArns?: readonly string[];
  ResourceArns?: readonly string[];
  Tags?: readonly { readonly Key: string; readonly Value?: string }[];
  Subnets?: readonly string[];
  SecurityGroups?: readonly string[];
}

/** Options accepted by every SDK call. */
export interface RequestOptions {
  /** HTTP verb of the call; defaults to `POST`. */
  method?: HttpMethod;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ElbClient}. */
export interface ElbClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Decoded service response. */
export interface ElbResponse {
  /** HTTP status code. */
  readonly status: number;
  /** Raw response body as text (the service answers with `text/xml`). */
  readonly text: string;
  /** Parsed JSON body when the response is JSON, otherwise `null`. */
  readonly json: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every operation name defined by the specification, in document order. */
export const OPERATION_NAMES = [
  "AddListenerCertificates",
  "AddTags",
  "CreateListener",
  "CreateLoadBalancer",
  "CreateRule",
  "CreateTargetGroup",
  "DeleteListener",
  "DeleteLoadBalancer",
  "DeleteRule",
  "DeleteTargetGroup",
  "DeregisterTargets",
  "DescribeAccountLimits",
  "DescribeListenerCertificates",
  "DescribeListeners",
  "DescribeLoadBalancerAttributes",
  "DescribeLoadBalancers",
  "DescribeRules",
  "DescribeSSLPolicies",
  "DescribeTags",
  "DescribeTargetGroupAttributes",
  "DescribeTargetGroups",
  "DescribeTargetHealth",
  "ModifyListener",
  "ModifyLoadBalancerAttributes",
  "ModifyRule",
  "ModifyTargetGroup",
  "ModifyTargetGroupAttributes",
  "RegisterTargets",
  "RemoveListenerCertificates",
  "RemoveTags",
  "SetIpAddressType",
  "SetRulePriorities",
  "SetSecurityGroups",
  "SetSubnets",
] as const;

/** Identifier of one operation. */
export type OperationName = (typeof OPERATION_NAMES)[number];

const OPERATION_SET: ReadonlySet<string> = new Set<string>(OPERATION_NAMES);

/** Narrows a string to an {@link OperationName}. */
export function isOperation(value: string): value is OperationName {
  return OPERATION_SET.has(value);
}

/** Every (method, path) pair defined by the specification. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_NAMES.flatMap((name) =>
  HTTP_METHODS.map((method) => ({
    method,
    path: `/#Action=${name}`,
    operationId: `${method}_${name}`,
  }))
);

/** Error thrown for every non-2xx response. */
export class ElbApiError extends Error {
  readonly status: number;
  readonly body: string;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: string, code?: string) {
    super(message);
    this.name = "ElbApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Inserts an encoded query string before the `#fragment` of `path`. */
export function withQuery(path: string, search: string): string {
  if (search.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${search}${tail}`;
}

function flatten(prefix: string, value: ParamValue, out: Array<[string, string]>): void {
  if (value === undefined || value === null) {
    return;
  }
  if (Array.isArray(value)) {
    (value as readonly ParamValue[]).forEach((item, index) => {
      flatten(`${prefix}.member.${index + 1}`, item, out);
    });
    return;
  }
  if (typeof value === "object") {
    const record = value as { readonly [key: string]: ParamValue };
    for (const key of Object.keys(record)) {
      flatten(`${prefix}.${key}`, record[key], out);
    }
    return;
  }
  out.push([prefix, String(value)]);
}

/**
 * Encodes request parameters using the AWS query protocol: nested lists become
 * `Name.member.N` and nested structures become `Name.Key` entries.
 *
 * When `includeAction` is set the operation name is added as `Action`, which is
 * how the `POST` form body addresses an operation.
 */
export function encodeParams(
  action: OperationName,
  params: ElbRequest,
  includeAction: boolean
): URLSearchParams {
  const entries: Array<[string, string]> = [];
  if (includeAction) {
    entries.push(["Action", action]);
  }
  entries.push(["Version", API_VERSION]);
  for (const key of Object.keys(params)) {
    flatten(key, params[key], entries);
  }
  return new URLSearchParams(entries);
}

function parseJson(text: string): unknown {
  if (text.trim().length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function errorCode(text: string): string | undefined {
  const match = /<Code>([^<]+)<\/Code>/.exec(text);
  return match?.[1];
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
 * Client for Elastic Load Balancing v2.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each operation stays a thin, typed wrapper around {@link call}.
 */
export class ElbClient {
  readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ElbClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://elasticloadbalancing.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      Accept: "text/xml",
      "Content-Type": "application/x-www-form-urlencoded",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `Action` selector. */
  operationPath(name: OperationName): string {
    return `/#Action=${name}`;
  }

  /** Endpoint declaration of one operation and verb. */
  endpoint(name: OperationName, method: HttpMethod): EndpointSpec {
    const operationId = `${method}_${name}`;
    return { method, path: this.operationPath(name), operationId };
  }

  /**
   * Invokes one operation.
   *
   * `GET` calls put `Version` and every parameter in the query string (the
   * `Action` selector stays in the fragment); `POST` calls send the same values
   * as a form-encoded body that also carries `Action`.
   */
  async call(
    name: OperationName,
    params: ElbRequest = {},
    options: RequestOptions = {}
  ): Promise<ElbResponse> {
    const method: HttpMethod = options.method ?? "POST";
    const wire = encodeParams(name, params, method === "POST");
    const path =
      method === "GET" ? withQuery(this.operationPath(name), wire.toString()) : this.operationPath(name);
    const url = this.buildUrl(path);
    const body = method === "POST" ? wire.toString() : undefined;
    const external = options.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return { status: response.status, text, json: parseJson(text) };
        }
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ElbApiError(
          `HTTP ${response.status} for ${name}`,
          response.status,
          text,
          errorCode(text)
        );
      } catch (error) {
        if (error instanceof ElbApiError || external?.aborted === true) {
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
    throw new Error(`retry loop for ${name} exhausted without a result`);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ElbClientConfig = {}): ElbClient {
  return new ElbClient(config);
}
