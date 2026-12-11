/**
 * Zero-dependency TypeScript SDK for Amazon AppConfig
 * (`apisguru-apis-amazonaws.com-appconfig-2019-10-09-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * The whole surface is table-driven: one generic request pipeline plus one
 * short row per OpenAPI operation in `./endpoints`, so the HTTP, retry, auth
 * and hardening logic exists exactly once.
 *
 * Hostile input is treated as hostile: path parameters are fully encoded and
 * dot-segment checked, origins are pinned to the configured base URL, header
 * values are CRLF checked, credential-bearing keys are redacted from errors,
 * and concurrent token refreshes are collapsed into a single flight.
 */
import { ROWS } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the `(METHOD, path)` pairs defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON scalar, array or object. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Query-string map. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameter map (`{ApplicationId}` -> `"abc1234"`). */
export type PathParams = Readonly<Record<string, string | number>>;

/** Extra headers supplied per call. */
export type HeadersInput = Readonly<Record<string, string>>;

/** Resolves the current bearer token (may be async, e.g. OAuth refresh). */
export type TokenProvider = () => string | Promise<string>;

/** Invoked after a credential-bearing 401 so the provider can refresh. */
export type TokenRefresher = () => void | Promise<void>;

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Query-string parameters. */
  readonly query?: Query;
  /** JSON request body. */
  readonly body?: JsonValue;
  /** Per-call headers (merged over client headers). */
  readonly headers?: HeadersInput;
  /** Caller abort signal. */
  readonly signal?: AbortSignal;
  /** Skip the automatic token refresh retry for this call. */
  readonly skipAuthRefresh?: boolean;
}

/** Constructor options for {@link AppConfigClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://appconfig.<region>.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: HeadersInput;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
  /** Bearer token source; its value is sent as `Authorization: Bearer <token>`. */
  readonly tokenProvider?: TokenProvider;
  /** Called once per credential-bearing 401 (shared by concurrent callers). */
  readonly tokenRefresher?: TokenRefresher;
}

/** A paginated collection response. */
export interface Page<T> {
  readonly Items?: readonly T[];
  readonly NextToken?: string;
}

/** An AppConfig application. */
export interface Application {
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
}

/** A configuration validator. */
export interface Validator {
  readonly Type?: string;
  readonly Content?: string;
}

/** A configuration profile. */
export interface ConfigurationProfile {
  readonly ApplicationId?: string;
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly LocationUri?: string;
  readonly RetrievalRoleArn?: string;
  readonly Validators?: readonly Validator[];
  readonly Type?: string;
}

/** A deployment strategy. */
export interface DeploymentStrategy {
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly DeploymentDurationInMinutes?: number;
  readonly GrowthType?: string;
  readonly GrowthFactor?: number;
  readonly FinalBakeTimeInMinutes?: number;
  readonly ReplicateTo?: string;
}

/** A CloudWatch alarm monitor. */
export interface Monitor {
  readonly AlarmArn?: string;
  readonly AlarmRoleArn?: string;
}

/** An environment (deployment group of targets). */
export interface Environment {
  readonly ApplicationId?: string;
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly State?: string;
  readonly Monitors?: readonly Monitor[];
}

/** An AppConfig extension. */
export interface Extension {
  readonly Id?: string;
  readonly Name?: string;
  readonly VersionNumber?: number;
  readonly Arn?: string;
  readonly Description?: string;
  readonly Actions?: Readonly<Record<string, JsonValue>>;
  readonly Parameters?: Readonly<Record<string, JsonValue>>;
}

/** An extension association. */
export interface ExtensionAssociation {
  readonly Id?: string;
  readonly ExtensionArn?: string;
  readonly ResourceArn?: string;
  readonly Arn?: string;
  readonly Parameters?: Readonly<Record<string, string>>;
  readonly ExtensionVersionNumber?: number;
}

/** A hosted configuration version. */
export interface HostedConfigurationVersion {
  readonly ApplicationId?: string;
  readonly ConfigurationProfileId?: string;
  readonly VersionNumber?: number;
  readonly Description?: string;
  readonly Content?: string;
  readonly ContentType?: string;
  readonly VersionLabel?: string;
}

/** A configuration deployment. */
export interface Deployment {
  readonly ApplicationId?: string;
  readonly EnvironmentId?: string;
  readonly DeploymentStrategyId?: string;
  readonly ConfigurationProfileId?: string;
  readonly DeploymentNumber?: number;
  readonly ConfigurationName?: string;
  readonly ConfigurationLocationUri?: string;
  readonly ConfigurationVersion?: string;
  readonly Description?: string;
  readonly DeploymentDurationInMinutes?: number;
  readonly GrowthType?: string;
  readonly GrowthFactor?: number;
  readonly FinalBakeTimeInMinutes?: number;
  readonly State?: string;
  readonly PercentageComplete?: number;
  readonly StartedAt?: string;
  readonly CompletedAt?: string;
  readonly KmsKeyArn?: string;
  readonly KmsKeyIdentifier?: string;
}

/** A retrieved configuration. */
export interface Configuration {
  readonly Content?: string;
}

/** Tags attached to a resource. */
export interface ResourceTags {
  readonly Tags?: Readonly<Record<string, string>>;
}

/** Error thrown for non-2xx responses. */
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

const REGION = "us-east-1";
const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const REDACTED = "[REDACTED]";
const SENSITIVE =
  /token|secret|password|passwd|credential|authorization|cookie|api[-_]?key|signature|session/i;
const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 32;
const MAX_NODES = 50_000;
const MAX_QUERY = 8_192;
const ABORTED = "The operation was aborted";

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function stop(signal: AbortSignal | undefined): void {
  if (signal?.aborted) {
    throw new Error(ABORTED);
  }
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Redact credential-bearing values from free-form text. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi, `$1 ${REDACTED}`)
    .replace(/\b(?:AKIA|ASIA)[A-Z0-9]{12,}\b/g, REDACTED)
    .replace(
      /((?:token|secret|password|api[-_]?key|authorization)["']?\s*[:=]\s*["']?)[^\s"',;&]+/gi,
      `$1${REDACTED}`
    );
}

/** Deep-redact a parsed response body before it is attached to an error. */
export function redactDeep(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>()
): unknown {
  if (depth > 8) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    return REDACTED;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((entry) => redactDeep(entry, depth + 1, seen));
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE.test(key) ? REDACTED : redactDeep(entry, depth + 1, seen);
  }
  return out;
}

/** Reject CR/LF (and NUL) in header values. */
export function safeHeader(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function safeHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new Error(`Invalid header name: ${redactSecrets(name).slice(0, 32)}`);
  }
  return name;
}

/**
 * Reject dot segments in a path parameter, in every encoding.
 *
 * Each round normalises `%2e`/`%2f`/`%5c` and then decodes once, so `..`,
 * `%2e%2e`, `..%2f`, `%252e%252e` and mixed forms are all caught.
 */
function noTraversal(name: string, raw: string): void {
  let current = raw;
  for (let round = 0; round < 3; round += 1) {
    const normalized = current
      .replace(/%2e/gi, ".")
      .replace(/%2f/gi, "/")
      .replace(/%5c/gi, "\\");
    for (const segment of normalized.split(/[\\/]/)) {
      if (segment === "." || segment === "..") {
        throw new Error(`Path traversal blocked in path parameter: ${name}`);
      }
    }
    let next = current;
    try {
      next = decodeURIComponent(current);
    } catch {
      return;
    }
    if (next === current) {
      return;
    }
    current = next;
  }
}

/**
 * Encode one path parameter.
 *
 * `encodeURIComponent` already escapes `/`, `\`, `%` and `#`, so hostile
 * values collapse into inert literals; dot segments are rejected outright.
 */
export function encodePathParam(name: string, value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (raw.length > 2_048) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  noTraversal(name, raw);
  return encodeURIComponent(raw);
}

function safeKey(key: string): void {
  if (FORBIDDEN.has(key)) {
    throw new Error(`Prototype pollution key blocked: ${key}`);
  }
}

/** Reject `__proto__` / `constructor` / `prototype` keys in request bodies. */
export function assertPollutionFree(value: unknown): void {
  let nodes = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const next = stack.pop();
    if (!next) break;
    const { value: node, depth } = next;
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload too large (node limit exceeded)");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Payload too deeply nested");
    }
    if (Array.isArray(node)) {
      for (const entry of node) stack.push({ value: entry, depth: depth + 1 });
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, entry] of Object.entries(node as Record<string, unknown>)) {
        safeKey(key);
        stack.push({ value: entry, depth: depth + 1 });
      }
    }
  }
}

/** Serialize a JSON body after rejecting pollution and unbounded nesting. */
export function serializeBody(body: JsonValue): string {
  assertPollutionFree(body);
  return JSON.stringify(body);
}

function queryScalar(key: string, value: string | number | boolean): string {
  safeKey(key);
  const text = String(value);
  if (text.length > MAX_QUERY) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(text)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  return text;
}

/**
 * Typed client for Amazon AppConfig.
 *
 * Every operation is available as a camel-cased method named after its
 * `operationId`; operations with path parameters take `(pathParams, options)`
 * and the rest take `(options)`.
 *
 * @example
 * const client = new AppConfigClient({ region: "eu-west-1" });
 * const app = await client.createApplication({ body: { Name: "MyMobileApp" } });
 */
export class AppConfigClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: HeadersInput;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly tokenRefresher: TokenRefresher | undefined;
  private refreshInFlight: Promise<void> | null = null;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? REGION;
    this.baseUrl = options.baseUrl ?? `https://appconfig.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
    this.tokenRefresher = options.tokenRefresher;
  }

  /**
   * Build a same-origin URL for an OpenAPI path.
   *
   * `{Param}` templates are replaced from `pathParams`, and a `#marker`
   * suffix (OpenAPI's way of disambiguating equivalent paths) is dropped
   * because those parameters travel in the query string or headers.
   */
  buildUrl(path: string, pathParams: PathParams = {}, query?: Query): URL {
    const origin = new URL(this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    if (origin.username !== "" || origin.password !== "") {
      throw new Error("Embedded credentials in base URL are not allowed");
    }
    const basePath = origin.pathname.replace(/\/+$/, "");
    const base = `${origin.origin}${basePath}`;
    const template = (path.split("#")[0] ?? path).replace(
      /\{([^}]+)\}/g,
      (_match: string, key: string) => {
        const value = Object.hasOwn(pathParams, key) ? pathParams[key] : undefined;
        if (value === undefined || value === "") {
          throw new Error(`Missing path parameter: ${key}`);
        }
        return encodePathParam(key, value);
      }
    );
    if (template.includes("//") || template.includes("\\")) {
      throw new Error("Invalid path template (double slash or backslash)");
    }
    const resolved = new URL(`${base}${template.startsWith("/") ? template : `/${template}`}`);
    if (resolved.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (basePath.length > 0 && !resolved.pathname.startsWith(basePath)) {
      throw new Error("URL path escaped the configured base path (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) resolved.searchParams.append(key, queryScalar(key, item));
      } else if (typeof value === "object") {
        continue;
      } else {
        resolved.searchParams.set(key, queryScalar(key, value));
      }
    }
    return resolved;
  }

  /** Collapse concurrent refreshes into one in-flight operation. */
  private refreshToken(): Promise<void> {
    if (!this.tokenRefresher) {
      return Promise.resolve();
    }
    if (!this.refreshInFlight) {
      const refresher = this.tokenRefresher;
      this.refreshInFlight = Promise.resolve()
        .then(() => refresher())
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  private async authHeader(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return undefined;
    }
    const token = await this.tokenProvider();
    if (typeof token !== "string" || token.length === 0) {
      throw new Error("Token provider returned an empty token");
    }
    safeHeader(token);
    return `Bearer ${token}`;
  }

  /** Execute any operation by method/path, used by generated and MCP callers. */
  async invoke<T>(
    method: string,
    path: string,
    pathParams: PathParams = {},
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
    const payload = options.body === undefined ? undefined : serializeBody(options.body);
    const upper = method.toUpperCase();
    if (!/^[A-Z]+$/.test(upper)) {
      throw new Error(`Invalid HTTP method: ${redactSecrets(upper).slice(0, 16)}`);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      stop(options.signal);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(safeHeaderName(key), safeHeader(value));
        }
        headers.set("Accept", "application/json");
        const authorization = await this.authHeader();
        if (authorization !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", authorization);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && options.skipAuthRefresh !== true && this.tokenRefresher) {
          await this.refreshToken();
          return this.invoke<T>(method, path, pathParams, { ...options, skipAuthRefresh: true });
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${upper} ${path}`,
          response.status,
          redactDeep(parsed)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        stop(options.signal);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          const safe = new Error(redactSecrets(error.message));
          safe.name = error.name;
          throw safe;
        }
        throw new Error("Request failed");
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${upper} ${path}`);
  }
}

/** Typed per-operation methods, all derived from the endpoint table. */
export interface AppConfigClient {
  createApplication(options?: CallOptions): Promise<Application>;
  listApplications(options?: CallOptions): Promise<Page<Application>>;
  createConfigurationProfile(
    pathParams: { readonly ApplicationId: string },
    options?: CallOptions
  ): Promise<ConfigurationProfile>;
  listConfigurationProfiles(
    pathParams: { readonly ApplicationId: string },
    options?: CallOptions
  ): Promise<Page<ConfigurationProfile>>;
  createDeploymentStrategy(options?: CallOptions): Promise<DeploymentStrategy>;
  listDeploymentStrategies(options?: CallOptions): Promise<Page<DeploymentStrategy>>;
  createEnvironment(
    pathParams: { readonly ApplicationId: string },
    options?: CallOptions
  ): Promise<Environment>;
  listEnvironments(
    pathParams: { readonly ApplicationId: string },
    options?: CallOptions
  ): Promise<Page<Environment>>;
  createExtension(options?: CallOptions): Promise<Extension>;
  listExtensions(options?: CallOptions): Promise<Page<Extension>>;
  createExtensionAssociation(options?: CallOptions): Promise<ExtensionAssociation>;
  listExtensionAssociations(options?: CallOptions): Promise<Page<ExtensionAssociation>>;
  createHostedConfigurationVersion(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options?: CallOptions
  ): Promise<HostedConfigurationVersion>;
  deleteApplication(
    pathParams: { readonly ApplicationId: string },
    options?: CallOptions
  ): Promise<void>;
  getApplication(
    pathParams: { readonly ApplicationId: string },
    options?: CallOptions
  ): Promise<Application>;
  updateApplication(
    pathParams: { readonly ApplicationId: string },
    options?: CallOptions
  ): Promise<Application>;
  deleteConfigurationProfile(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options?: CallOptions
  ): Promise<void>;
  getConfigurationProfile(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options?: CallOptions
  ): Promise<ConfigurationProfile>;
  updateConfigurationProfile(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options?: CallOptions
  ): Promise<ConfigurationProfile>;
  deleteDeploymentStrategy(
    pathParams: { readonly DeploymentStrategyId: string },
    options?: CallOptions
  ): Promise<void>;
  deleteEnvironment(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options?: CallOptions
  ): Promise<void>;
  getEnvironment(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options?: CallOptions
  ): Promise<Environment>;
  updateEnvironment(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options?: CallOptions
  ): Promise<Environment>;
  deleteExtension(
    pathParams: { readonly ExtensionIdentifier: string },
    options?: CallOptions
  ): Promise<void>;
  getExtension(
    pathParams: { readonly ExtensionIdentifier: string },
    options?: CallOptions
  ): Promise<Extension>;
  updateExtension(
    pathParams: { readonly ExtensionIdentifier: string },
    options?: CallOptions
  ): Promise<Extension>;
  deleteExtensionAssociation(
    pathParams: { readonly ExtensionAssociationId: string },
    options?: CallOptions
  ): Promise<void>;
  getExtensionAssociation(
    pathParams: { readonly ExtensionAssociationId: string },
    options?: CallOptions
  ): Promise<ExtensionAssociation>;
  updateExtensionAssociation(
    pathParams: { readonly ExtensionAssociationId: string },
    options?: CallOptions
  ): Promise<ExtensionAssociation>;
  deleteHostedConfigurationVersion(
    pathParams: {
      readonly ApplicationId: string;
      readonly ConfigurationProfileId: string;
      readonly VersionNumber: number;
    },
    options?: CallOptions
  ): Promise<void>;
  getHostedConfigurationVersion(
    pathParams: {
      readonly ApplicationId: string;
      readonly ConfigurationProfileId: string;
      readonly VersionNumber: number;
    },
    options?: CallOptions
  ): Promise<HostedConfigurationVersion>;
  getConfiguration(
    pathParams: {
      readonly Application: string;
      readonly Environment: string;
      readonly Configuration: string;
    },
    options?: CallOptions
  ): Promise<Configuration>;
  getDeployment(
    pathParams: {
      readonly ApplicationId: string;
      readonly EnvironmentId: string;
      readonly DeploymentNumber: number;
    },
    options?: CallOptions
  ): Promise<Deployment>;
  stopDeployment(
    pathParams: {
      readonly ApplicationId: string;
      readonly EnvironmentId: string;
      readonly DeploymentNumber: number;
    },
    options?: CallOptions
  ): Promise<Deployment>;
  getDeploymentStrategy(
    pathParams: { readonly DeploymentStrategyId: string },
    options?: CallOptions
  ): Promise<DeploymentStrategy>;
  updateDeploymentStrategy(
    pathParams: { readonly DeploymentStrategyId: string },
    options?: CallOptions
  ): Promise<DeploymentStrategy>;
  listDeployments(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options?: CallOptions
  ): Promise<Page<Deployment>>;
  startDeployment(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options?: CallOptions
  ): Promise<Deployment>;
  listHostedConfigurationVersions(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options?: CallOptions
  ): Promise<Page<HostedConfigurationVersion>>;
  listTagsForResource(
    pathParams: { readonly ResourceArn: string },
    options?: CallOptions
  ): Promise<ResourceTags>;
  tagResource(
    pathParams: { readonly ResourceArn: string },
    options?: CallOptions
  ): Promise<void>;
  untagResource(
    pathParams: { readonly ResourceArn: string },
    options?: CallOptions
  ): Promise<void>;
  validateConfiguration(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options?: CallOptions
  ): Promise<void>;
}

type OperationMethod = (
  this: AppConfigClient,
  first?: PathParams | CallOptions,
  second?: CallOptions
) => Promise<unknown>;

const prototype = AppConfigClient.prototype as unknown as Record<string, OperationMethod>;

for (const [method, path, operationId] of ROWS) {
  const templated = path.includes("{");
  prototype[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: AppConfigClient,
    first?: PathParams | CallOptions,
    second?: CallOptions
  ): Promise<unknown> {
    return templated
      ? this.invoke(method, path, (first ?? {}) as PathParams, second)
      : this.invoke(method, path, {}, first as CallOptions | undefined);
  };
}

/** Convenience factory mirroring `new AppConfigClient(options)`. */
export function createClient(options: ClientOptions = {}): AppConfigClient {
  return new AppConfigClient(options);
}
