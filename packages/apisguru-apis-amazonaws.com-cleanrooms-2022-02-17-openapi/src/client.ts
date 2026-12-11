/**
 * Zero-dependency TypeScript SDK for the AWS Clean Rooms Service API
 * (`cleanrooms`, version 2022-02-17), built only on Web Standards.
 *
 * The whole surface is table-driven: every operation is one row of
 * {@link OPERATIONS} and every client method is generated from that row, which
 * keeps the minified bundle small while preserving 100% endpoint parity.
 *
 * Every outbound request is hardened: path parameters are traversal-checked,
 * URLs are pinned to the configured origin, header values are CRLF-checked,
 * payloads are depth-bounded and stripped of prototype keys.
 */
import {
  MAX_BODY_BYTES,
  assertSafeHeader,
  assertSafePath,
  assertSafePathParam,
  isForbiddenKey,
  sanitizePayload,
} from "./security";

/** Loose JSON object shape used for request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Values accepted for a query string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/** Query string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Values substituted into `{name}` placeholders of a path template. */
export type PathParams = Record<string, string>;

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Options accepted by {@link CleanRoomsClient.invoke}. */
export interface InvokeOptions extends CallOptions {
  pathParams?: PathParams;
}

/** Configuration for {@link CleanRoomsClient}. */
export interface CleanRoomsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CleanRoomsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operation: string;

  constructor(message: string, status: number, body: unknown, operation: string) {
    super(message);
    this.name = "CleanRoomsApiError";
    this.status = status;
    this.body = body;
    this.operation = operation;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://cleanrooms.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Every operation of the Clean Rooms API as `[method, pathTemplate]`, keyed by
 * its `operationId`. A `#name` suffix marks the query parameter that receives
 * the extra positional argument of a method (see {@link createMethod}).
 */
const OPERATIONS = {
  BatchGetCollaborationAnalysisTemplate: ["POST", "/collaborations/{collaborationIdentifier}/batch-analysistemplates"],
  BatchGetSchema: ["POST", "/collaborations/{collaborationIdentifier}/batch-schema"],
  CreateAnalysisTemplate: ["POST", "/memberships/{membershipIdentifier}/analysistemplates"],
  ListAnalysisTemplates: ["GET", "/memberships/{membershipIdentifier}/analysistemplates"],
  CreateCollaboration: ["POST", "/collaborations"],
  ListCollaborations: ["GET", "/collaborations"],
  CreateConfiguredTable: ["POST", "/configuredTables"],
  ListConfiguredTables: ["GET", "/configuredTables"],
  CreateConfiguredTableAnalysisRule: ["POST", "/configuredTables/{configuredTableIdentifier}/analysisRule"],
  CreateConfiguredTableAssociation: ["POST", "/memberships/{membershipIdentifier}/configuredTableAssociations"],
  ListConfiguredTableAssociations: ["GET", "/memberships/{membershipIdentifier}/configuredTableAssociations"],
  CreateMembership: ["POST", "/memberships"],
  ListMemberships: ["GET", "/memberships"],
  DeleteAnalysisTemplate: ["DELETE", "/memberships/{membershipIdentifier}/analysistemplates/{analysisTemplateIdentifier}"],
  GetAnalysisTemplate: ["GET", "/memberships/{membershipIdentifier}/analysistemplates/{analysisTemplateIdentifier}"],
  UpdateAnalysisTemplate: ["PATCH", "/memberships/{membershipIdentifier}/analysistemplates/{analysisTemplateIdentifier}"],
  DeleteCollaboration: ["DELETE", "/collaborations/{collaborationIdentifier}"],
  GetCollaboration: ["GET", "/collaborations/{collaborationIdentifier}"],
  UpdateCollaboration: ["PATCH", "/collaborations/{collaborationIdentifier}"],
  DeleteConfiguredTable: ["DELETE", "/configuredTables/{configuredTableIdentifier}"],
  GetConfiguredTable: ["GET", "/configuredTables/{configuredTableIdentifier}"],
  UpdateConfiguredTable: ["PATCH", "/configuredTables/{configuredTableIdentifier}"],
  DeleteConfiguredTableAnalysisRule: ["DELETE", "/configuredTables/{configuredTableIdentifier}/analysisRule/{analysisRuleType}"],
  GetConfiguredTableAnalysisRule: ["GET", "/configuredTables/{configuredTableIdentifier}/analysisRule/{analysisRuleType}"],
  UpdateConfiguredTableAnalysisRule: ["PATCH", "/configuredTables/{configuredTableIdentifier}/analysisRule/{analysisRuleType}"],
  DeleteConfiguredTableAssociation: ["DELETE", "/memberships/{membershipIdentifier}/configuredTableAssociations/{configuredTableAssociationIdentifier}"],
  GetConfiguredTableAssociation: ["GET", "/memberships/{membershipIdentifier}/configuredTableAssociations/{configuredTableAssociationIdentifier}"],
  UpdateConfiguredTableAssociation: ["PATCH", "/memberships/{membershipIdentifier}/configuredTableAssociations/{configuredTableAssociationIdentifier}"],
  DeleteMember: ["DELETE", "/collaborations/{collaborationIdentifier}/member/{accountId}"],
  DeleteMembership: ["DELETE", "/memberships/{membershipIdentifier}"],
  GetMembership: ["GET", "/memberships/{membershipIdentifier}"],
  UpdateMembership: ["PATCH", "/memberships/{membershipIdentifier}"],
  GetCollaborationAnalysisTemplate: ["GET", "/collaborations/{collaborationIdentifier}/analysistemplates/{analysisTemplateArn}"],
  GetProtectedQuery: ["GET", "/memberships/{membershipIdentifier}/protectedQueries/{protectedQueryIdentifier}"],
  UpdateProtectedQuery: ["PATCH", "/memberships/{membershipIdentifier}/protectedQueries/{protectedQueryIdentifier}"],
  GetSchema: ["GET", "/collaborations/{collaborationIdentifier}/schemas/{name}"],
  GetSchemaAnalysisRule: ["GET", "/collaborations/{collaborationIdentifier}/schemas/{name}/analysisRule/{type}"],
  ListCollaborationAnalysisTemplates: ["GET", "/collaborations/{collaborationIdentifier}/analysistemplates"],
  ListMembers: ["GET", "/collaborations/{collaborationIdentifier}/members"],
  ListProtectedQueries: ["GET", "/memberships/{membershipIdentifier}/protectedQueries"],
  StartProtectedQuery: ["POST", "/memberships/{membershipIdentifier}/protectedQueries"],
  ListSchemas: ["GET", "/collaborations/{collaborationIdentifier}/schemas"],
  ListTagsForResource: ["GET", "/tags/{resourceArn}"],
  TagResource: ["POST", "/tags/{resourceArn}"],
  UntagResource: ["DELETE", "/tags/{resourceArn}#tagKeys"],
} as const;

/** Identifier of any operation exposed by this SDK. */
export type OperationId = keyof typeof OPERATIONS;

/** Every `(method, path)` pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(OPERATIONS).map(
  ([operationId, [method, path]]) => ({ method, path, operationId })
);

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

/** Substitutes `{name}` placeholders, validating then percent-encoding values. */
export function buildPath(template: string, pathParams: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = pathParams[name] ?? "";
    assertSafePathParam(name, value);
    return encodeURIComponent(value);
  });
}

/** Appends query parameters to `path`, keeping any `#fragment` at the end. */
export function withQuery(path: string, params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (isForbiddenKey(key) || value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/**
 * Resolves `path` against `baseUrl` while refusing protocol-relative,
 * absolute-URL, backslash-smuggled or control-character paths that would
 * escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  assertSafePath(path);
  const base = new URL(baseUrl);
  const trimmed = path.trim();
  const relative = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const hasScheme = /^\/?[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  if (relative.startsWith("//") || hasScheme) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Method name of an operation on the client: the id with a lowercase head. */
export type MethodName = Uncapitalize<OperationId>;

/** Positional signature shared by every generated operation method. */
export type OperationMethod = (...args: unknown[]) => Promise<JsonObject>;

/** The generated methods of {@link CleanRoomsClient}, one per operation. */
export type CleanRoomsOperations = { [K in MethodName]: OperationMethod };

class Transport {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CleanRoomsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://cleanrooms.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** The normalized base URL requests are sent to. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Invokes an operation by id: fills path parameters, appends the query
   * string, serializes the JSON body and retries retryable failures.
   */
  async invoke<T = JsonObject>(operationId: OperationId, options: InvokeOptions = {}): Promise<T> {
    const entry = OPERATIONS[operationId] as readonly [string, string];
    const method = entry[0];
    const withParams = withQuery(buildPath(entry[1], options.pathParams), options.query);
    const url = this.buildUrl(withParams.replace(/#.*$/, ""));
    const external = options.signal ?? this.signal;
    const hasBody = method !== "GET" && method !== "DELETE";
    const payload =
      hasBody && options.body !== undefined ? this.serialize(options.body) : undefined;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `CleanRoomsService.${operationId}`);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new CleanRoomsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          operationId
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CleanRoomsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.backoffMs(attempt, null));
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

  private serialize(body: JsonObject): string {
    const safe = sanitizePayload(body);
    const text = JSON.stringify(safe ?? {});
    if (text.length > MAX_BODY_BYTES) {
      throw new Error("Request body exceeds the maximum allowed size");
    }
    return text;
  }

  private backoffMs(attempt: number, retryAfter: string | null): number {
    const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.retryBaseDelayMs * (attempt + 1);
  }
}

/** A fully generated client: transport plus one method per operation. */
export type CleanRoomsClient = Transport & CleanRoomsOperations;

/** Runtime constructor of {@link CleanRoomsClient}. */
export const CleanRoomsClient = Transport as unknown as {
  new (config?: CleanRoomsClientConfig): CleanRoomsClient;
  readonly prototype: CleanRoomsClient;
};

function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Builds one method from a table row. Positional arguments are the path
 * parameters in template order, then the body (POST/PATCH) or the query map
 * (GET/DELETE), then per-call options. A `#name` suffix in the template marks a
 * query parameter that receives its own positional argument.
 */
function createMethod(operationId: OperationId): OperationMethod {
  const [method, template] = OPERATIONS[operationId];
  const hashAt = template.indexOf("#");
  const path = hashAt < 0 ? template : template.slice(0, hashAt);
  const extra = hashAt < 0 ? "" : template.slice(hashAt + 1);
  const names = pathParamNames(path);
  const isBody = method === "POST" || method === "PATCH";
  return function (this: Transport, ...args: unknown[]): Promise<JsonObject> {
    const pathParams: PathParams = {};
    for (let index = 0; index < names.length; index += 1) {
      pathParams[names[index] as string] = String(args[index]);
    }
    const payload = args[names.length];
    const options = (args[names.length + 1] ?? {}) as CallOptions;
    const query: QueryParams = {};
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (!isForbiddenKey(key)) {
        query[key] = value;
      }
    }
    if (extra !== "") {
      query[extra] = payload as QueryValue;
    } else if (!isBody && payload !== undefined) {
      for (const [key, value] of Object.entries(payload as Record<string, QueryValue>)) {
        if (!isForbiddenKey(key)) {
          query[key] = value;
        }
      }
    }
    const body = isBody ? ((payload as JsonObject | undefined) ?? options.body ?? {}) : options.body;
    return this.invoke(operationId, { ...options, pathParams, query, body });
  };
}

for (const operationId of Object.keys(OPERATIONS) as OperationId[]) {
  const name = (operationId.charAt(0).toLowerCase() + operationId.slice(1)) as MethodName;
  (Transport.prototype as unknown as Record<string, OperationMethod>)[name] =
    createMethod(operationId);
}

/** Creates a client with the given configuration. */
export function createClient(config: CleanRoomsClientConfig = {}): CleanRoomsClient {
  return new CleanRoomsClient(config);
}
