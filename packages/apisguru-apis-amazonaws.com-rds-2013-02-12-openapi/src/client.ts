/**
 * Zero-dependency TypeScript SDK for the Amazon Relational Database Service
 * API, version 2013-02-12.
 *
 * Every operation is exposed as a `GET` and a `POST` on the AWS Query
 * protocol path `/#Action=<ActionName>`, exactly as declared in the OpenAPI
 * document `specs/valid/apisguru-apis-amazonaws.com-rds-2013-02-12-openapi.json`.
 * Only Web Standards are used: fetch, URL, URLSearchParams, Headers and
 * AbortController.
 */

/** HTTP methods supported by the AWS Query protocol. */
export type HttpMethod = "GET" | "POST";

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request overrides. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link RdsClient}. */
export interface RdsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RdsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RdsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Normalised response returned by every SDK method. */
export interface RdsResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly contentType: string;
  readonly body: string;
}

/** API version sent as the `Version` query parameter. */
export const API_VERSION = "2013-02-12";

/** Default endpoint, the us-east-1 RDS regional endpoint. */
export const DEFAULT_BASE_URL = "https://rds.us-east-1.amazonaws.com";

/** Prefix shared by every AWS Query operation path. */
export const ACTION_PREFIX = "/#Action=";

/** Primitive parameter values accepted by the AWS Query protocol. */
export type ParamValue = string | number | boolean;

/** A list parameter: primitives or flat structures. */
export type ParamList = readonly (ParamValue | Record<string, ParamValue>)[];

/** Parameters of one AWS Query operation. */
export type RdsParams = Record<string, ParamValue | ParamList | undefined>;

/** Every action implemented by this SDK. */
export const RDS_ACTIONS = [
  "AddSourceIdentifierToSubscription",
  "AddTagsToResource",
  "AuthorizeDBSecurityGroupIngress",
  "CopyDBSnapshot",
  "CreateDBInstance",
  "CreateDBInstanceReadReplica",
  "CreateDBParameterGroup",
  "CreateDBSecurityGroup",
  "CreateDBSnapshot",
  "CreateDBSubnetGroup",
  "CreateEventSubscription",
  "CreateOptionGroup",
  "DeleteDBInstance",
  "DeleteDBParameterGroup",
  "DeleteDBSecurityGroup",
  "DeleteDBSnapshot",
  "DeleteDBSubnetGroup",
  "DeleteEventSubscription",
  "DeleteOptionGroup",
  "DescribeDBEngineVersions",
  "DescribeDBInstances",
  "DescribeDBLogFiles",
  "DescribeDBParameterGroups",
  "DescribeDBParameters",
  "DescribeDBSecurityGroups",
  "DescribeDBSnapshots",
  "DescribeDBSubnetGroups",
  "DescribeEngineDefaultParameters",
  "DescribeEventCategories",
  "DescribeEventSubscriptions",
  "DescribeEvents",
  "DescribeOptionGroupOptions",
  "DescribeOptionGroups",
  "DescribeOrderableDBInstanceOptions",
  "DescribeReservedDBInstances",
  "DescribeReservedDBInstancesOfferings",
  "DownloadDBLogFilePortion",
  "ListTagsForResource",
  "ModifyDBInstance",
  "ModifyDBParameterGroup",
  "ModifyDBSubnetGroup",
  "ModifyEventSubscription",
  "ModifyOptionGroup",
  "PromoteReadReplica",
  "PurchaseReservedDBInstancesOffering",
  "RebootDBInstance",
  "RemoveSourceIdentifierFromSubscription",
  "RemoveTagsFromResource",
  "ResetDBParameterGroup",
  "RestoreDBInstanceFromDBSnapshot",
  "RestoreDBInstanceToPointInTime",
  "RevokeDBSecurityGroupIngress",
] as const;

/** Union of every action name. */
export type RdsAction = (typeof RDS_ACTIONS)[number];

function endpoint(method: HttpMethod, action: RdsAction): EndpointSpec {
  return { method, path: `${ACTION_PREFIX}${action}`, operationId: `${method}_${action}` };
}

/** Every (method, path) pair exposed by this SDK: one GET and one POST per action. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = RDS_ACTIONS.flatMap((action) => [
  endpoint("GET", action),
  endpoint("POST", action),
]);

/** Extracts the action name from an AWS Query path. */
export function actionFromPath(path: string): RdsAction {
  const action = path.startsWith(ACTION_PREFIX) ? path.slice(ACTION_PREFIX.length) : path;
  const known = RDS_ACTIONS.find((candidate) => candidate === action);
  if (known === undefined) {
    throw new Error(`Unknown RDS action path: ${path}`);
  }
  return known;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

/** Reads the text content of the first `<tag>` element of an XML body. */
export function readTag(body: string, tag: string): string | undefined {
  const open = `<${tag}>`;
  const start = body.indexOf(open);
  if (start < 0) {
    return undefined;
  }
  const end = body.indexOf(`</${tag}>`, start + open.length);
  if (end < 0) {
    return undefined;
  }
  return body.slice(start + open.length, end);
}

/**
 * Flattens parameters into AWS Query pairs, expanding lists as
 * `Name.member.N` and structure entries as `Name.member.N.Field`.
 */
export function serializeParams(params: RdsParams = {}): Array<[string, string]> {
  const pairs: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    if (typeof value === "object") {
      value.forEach((item, index) => {
        const member = `${key}.member.${index + 1}`;
        if (typeof item === "object") {
          for (const [field, fieldValue] of Object.entries(item)) {
            if (fieldValue !== undefined) {
              pairs.push([`${member}.${field}`, String(fieldValue)]);
            }
          }
        } else {
          pairs.push([member, String(item)]);
        }
      });
    } else {
      pairs.push([key, String(value)]);
    }
  }
  return pairs;
}

/**
 * Client for the Amazon RDS API.
 *
 * Transport concerns (timeouts, abort signals and retry with exponential
 * backoff) live in {@link RdsClient.call} so every action stays a thin,
 * typed wrapper.
 */
export class RdsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RdsClientConfig = {}) {
    const region = config.region;
    const derived =
      region === undefined ? DEFAULT_BASE_URL : `https://rds.${region}.amazonaws.com`;
    this.baseUrl = (config.baseUrl ?? derived).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "text/xml",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Base URL used by this client. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Builds the request URL for an action, keeping the configured origin. */
  buildUrl(action: RdsAction, query?: URLSearchParams): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const path = `${base.pathname.replace(/\/+$/, "")}/`;
    const url = new URL(`${base.origin}${path}`);
    url.searchParams.set("Action", action);
    url.searchParams.set("Version", API_VERSION);
    if (query !== undefined) {
      for (const [key, value] of query) {
        url.searchParams.append(key, value);
      }
    }
    url.hash = `Action=${action}`;
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Executes one operation, retrying transient failures. */
  async call(
    method: HttpMethod,
    action: RdsAction,
    params: RdsParams = {},
    options?: RequestOptions
  ): Promise<RdsResponse> {
    const pairs = serializeParams(params);
    const query = new URLSearchParams();
    if (method === "GET") {
      for (const [key, value] of pairs) {
        query.append(key, value);
      }
    }
    const url = this.buildUrl(action, query);
    const body =
      method === "POST"
        ? new URLSearchParams([
            ["Action", action],
            ["Version", API_VERSION],
            ...pairs,
          ]).toString()
        : undefined;
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (method === "POST") {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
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
          return {
            status: response.status,
            headers: response.headers,
            contentType: response.headers.get("Content-Type") ?? "",
            body: text,
          };
        }
        const parsed = parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RdsApiError(`HTTP ${response.status} for ${action}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof RdsApiError) {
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

  /** Executes an action with the HTTP GET flavour of the AWS Query protocol. */
  get(action: RdsAction, params: RdsParams = {}, options?: RequestOptions): Promise<RdsResponse> {
    return this.call("GET", action, params, options);
  }

  /** Executes an action with the HTTP POST flavour of the AWS Query protocol. */
  post(action: RdsAction, params: RdsParams = {}, options?: RequestOptions): Promise<RdsResponse> {
    return this.call("POST", action, params, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RdsClientConfig = {}): RdsClient {
  return new RdsClient(config);
}
