/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API (2018-02-01).
 * Uses only Web Standards: fetch, URL and AbortController.
 *
 * Every operation is one row in the route table. A single generic request
 * implementation plus a prototype loop provides all 41 typed methods, which
 * keeps the bundle small.
 *
 * The hot path is allocation-free: path templates are compiled once into
 * literal/parameter parts, the base origin and the validated static headers are
 * cached per client, the `api-version` query prefix is precomputed once, and
 * query strings are assembled by concatenation directly from the caller input
 * instead of building a `URL` object or an intermediate query bag per call.
 */
import { ROWS } from "./rows.js";
import type {
  ClientOptions,
  Deployment,
  DeploymentExportResult,
  DeploymentExtended,
  DeploymentListResult,
  DeploymentOperation,
  DeploymentOperationsListResult,
  DeploymentScope,
  DeploymentValidateResult,
  ExportTemplateRequest,
  GenericResource,
  OAuthToken,
  Provider,
  ProviderListResult,
  RequestInput,
  ResourceGroup,
  ResourceGroupExportResult,
  ResourceGroupListResult,
  ResourceGroupPatchable,
  ResourceGroupScope,
  ResourceIdScope,
  ResourceListResult,
  ResourceScope,
  ResourcesMoveInfo,
  SdkEndpoint,
  SubscriptionScope,
  TagDetails,
  TagScope,
  TagValue,
  TagValueScope,
  TagsListResult,
  TemplateHashResult,
  TokenProvider,
} from "./types.js";

export * from "./types.js";
export { ROWS, type RouteRow } from "./rows.js";

/** Manifest of every supported (method, path) pair. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.name,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const AUTH_STATUS = new Set([401, 403]);

/** Query parameters forwarded as `$name`; every other key is a path parameter or the body. */
const QUERY_KEYS = ["filter", "expand", "top"] as const;

/** Traversal markers, backslashes, control characters and percent-encoded separators are refused. */
const UNSAFE_PATH_SEQUENCE = /\.\.|\\|[\u0000-\u001f\u007f]|%(?:2e|2f|5c|00|0a|0d)/i;

/** Prototype-pollution keys refused anywhere inside a request payload. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a request payload. */
const MAX_DEPTH = 32;

const FORWARD_SLASH = 47;
const CONTENT_TYPE = "Content-Type";
const AUTHORIZATION = "Authorization";
const JSON_CONTENT_TYPE = "application/json";

/** A path template split into literal parts and parameter names once, at module load. */
interface CompiledPath {
  readonly parts: readonly string[];
  readonly keys: readonly string[];
}

const PATH_CACHE = new Map<string, CompiledPath>();

function compilePath(template: string): CompiledPath {
  const cached = PATH_CACHE.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const parts: string[] = [];
  const keys: string[] = [];
  let start = 0;
  for (;;) {
    const open = template.indexOf("{", start);
    if (open < 0) {
      break;
    }
    const close = template.indexOf("}", open);
    if (close < 0) {
      break;
    }
    parts.push(template.slice(start, open));
    keys.push(template.slice(open + 1, close));
    start = close + 1;
  }
  parts.push(template.slice(start));
  const compiled: CompiledPath = { parts, keys };
  PATH_CACHE.set(template, compiled);
  return compiled;
}

/** Collapses duplicate separators only when they can actually occur, then forces a leading slash. */
function normalizePath(path: string): string {
  const collapsed = path.indexOf("//") < 0 ? path : path.replace(/\/{2,}/g, "/");
  return collapsed.charCodeAt(0) === FORWARD_SLASH ? collapsed : `/${collapsed}`;
}

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || UNSAFE_PATH_SEQUENCE.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (raw.indexOf("/") < 0) {
    return encodeURIComponent(raw);
  }
  return raw.split("/").map(encodeURIComponent).join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const { parts, keys } = compilePath(template);
  let resolved = parts[0] ?? "";
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index] as string;
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    resolved += sanitizePathParam(value) + (parts[index + 1] ?? "");
  }
  return normalizePath(resolved);
}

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

/**
 * Rejects prototype-polluting payloads and absurdly nested documents.
 * Iterative on purpose: a deeply nested hostile payload cannot overflow the stack.
 */
export function assertSafePayload(value: unknown): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  const nodes: unknown[] = [value];
  const depths: number[] = [0];
  while (nodes.length > 0) {
    const node = nodes.pop();
    const depth = depths.pop() as number;
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload nesting exceeds ${MAX_DEPTH} levels`);
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    const nextDepth = depth + 1;
    if (Array.isArray(node)) {
      for (const item of node) {
        nodes.push(item);
        depths.push(nextDepth);
      }
      continue;
    }
    for (const key of Object.keys(node)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe payload key: ${key}`);
      }
      nodes.push((node as Record<string, unknown>)[key]);
      depths.push(nextDepth);
    }
  }
}

/** Rejects header names/values that could smuggle a second header line. */
export function assertSafeHeader(name: string, value: string): void {
  if (name.length === 0 || /[^\w!#$%&'*+.^`|~-]/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/** Strips credentials so they can never reach an error message or a log. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(Bearer|Basic)\s+[^\s"',;]+/gi, "$1 <redacted>")
    .replace(/(access_token=)[^&"\s]+/gi, "$1<redacted>");
}

function requireValue(name: string, value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Parses a Retry-After header value expressed either in seconds or as an HTTP date. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.max(0, date - now);
}

/** Typed surface of every operation. Erased at runtime: the implementation is the ROWS loop. */
export interface ResourceManagementApi {
  calculateTemplateHash(template: Record<string, unknown>): Promise<TemplateHashResult | undefined>;
  listProviders(params: SubscriptionScope & { top?: number; expand?: string }): Promise<ProviderListResult | undefined>;
  getProvider(params: SubscriptionScope & { resourceProviderNamespace: string; expand?: string }): Promise<Provider | undefined>;
  registerProvider(params: SubscriptionScope & { resourceProviderNamespace: string }): Promise<Provider | undefined>;
  unregisterProvider(params: SubscriptionScope & { resourceProviderNamespace: string }): Promise<Provider | undefined>;
  listResourcesByResourceGroup(params: ResourceGroupScope & { filter?: string; expand?: string; top?: number }): Promise<ResourceListResult | undefined>;
  moveResources(params: SubscriptionScope & { sourceResourceGroupName: string; body: ResourcesMoveInfo }): Promise<void>;
  validateMoveResources(params: SubscriptionScope & { sourceResourceGroupName: string; body: ResourcesMoveInfo }): Promise<void>;
  listResourceGroups(params: SubscriptionScope & { filter?: string; top?: number }): Promise<ResourceGroupListResult | undefined>;
  deleteResourceGroup(params: ResourceGroupScope): Promise<void>;
  getResourceGroup(params: ResourceGroupScope): Promise<ResourceGroup | undefined>;
  checkResourceGroupExistence(params: ResourceGroupScope): Promise<boolean>;
  updateResourceGroup(params: ResourceGroupScope & { body: ResourceGroupPatchable }): Promise<ResourceGroup | undefined>;
  createOrUpdateResourceGroup(params: ResourceGroupScope & { body: ResourceGroup }): Promise<ResourceGroup | undefined>;
  listDeploymentOperations(params: DeploymentScope & { top?: number }): Promise<DeploymentOperationsListResult | undefined>;
  getDeploymentOperation(params: DeploymentScope & { operationId: string }): Promise<DeploymentOperation | undefined>;
  exportResourceGroupTemplate(params: ResourceGroupScope & { body: ExportTemplateRequest }): Promise<ResourceGroupExportResult | undefined>;
  listDeploymentsByResourceGroup(params: ResourceGroupScope & { filter?: string; top?: number }): Promise<DeploymentListResult | undefined>;
  deleteDeployment(params: DeploymentScope): Promise<void>;
  getDeployment(params: DeploymentScope): Promise<DeploymentExtended | undefined>;
  checkDeploymentExistence(params: DeploymentScope): Promise<boolean>;
  createOrUpdateDeployment(params: DeploymentScope & { body: Deployment }): Promise<DeploymentExtended | undefined>;
  cancelDeployment(params: DeploymentScope): Promise<void>;
  exportDeploymentTemplate(params: DeploymentScope): Promise<DeploymentExportResult | undefined>;
  validateDeployment(params: DeploymentScope & { body: Deployment }): Promise<DeploymentValidateResult | undefined>;
  deleteResource(params: ResourceScope): Promise<void>;
  getResource(params: ResourceScope): Promise<GenericResource | undefined>;
  checkResourceExistence(params: ResourceScope): Promise<boolean>;
  updateResource(params: ResourceScope & { body: GenericResource }): Promise<GenericResource | undefined>;
  createOrUpdateResource(params: ResourceScope & { body: GenericResource }): Promise<GenericResource | undefined>;
  listResources(params: SubscriptionScope & { filter?: string; expand?: string; top?: number }): Promise<ResourceListResult | undefined>;
  listTags(params: SubscriptionScope): Promise<TagsListResult | undefined>;
  deleteTag(params: TagScope): Promise<void>;
  createOrUpdateTag(params: TagScope): Promise<TagDetails | undefined>;
  deleteTagValue(params: TagValueScope): Promise<void>;
  createOrUpdateTagValue(params: TagValueScope): Promise<TagValue | undefined>;
  deleteResourceById(params: ResourceIdScope & { apiVersion?: string }): Promise<void>;
  getResourceById(params: ResourceIdScope): Promise<GenericResource | undefined>;
  checkResourceExistenceById(params: ResourceIdScope): Promise<boolean>;
  updateResourceById(params: ResourceIdScope & { body: GenericResource }): Promise<GenericResource | undefined>;
  createOrUpdateResourceById(params: ResourceIdScope & { body: GenericResource }): Promise<GenericResource | undefined>;
}

export interface ResourceManagementClient extends ResourceManagementApi {}

/** Appends one `$key=value` query pair without allocating an intermediate object. */
function appendQuery(url: string, key: string, value: unknown): string {
  const kind = typeof value;
  if (kind !== "string" && kind !== "number" && kind !== "boolean") {
    return url;
  }
  if (kind === "string" && (value as string).length === 0) {
    return url;
  }
  return url + "&$" + key + "=" + encodeURIComponent(String(value));
}

export class ResourceManagementClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly maxDelayMs: number;
  private readonly maxAuthRetries: number;
  private readonly apiVersion: string;
  private readonly apiVersionQuery: string;
  private readonly tokenProvider: TokenProvider | undefined;
  private token: OAuthToken | undefined;
  private inflightToken: Promise<OAuthToken> | undefined;
  private cachedOrigin: string | undefined;
  private cachedHeaders: Headers | undefined;
  private cachedJsonHeaders: Headers | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.maxAuthRetries = options.maxAuthRetries ?? 1;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiVersionQuery = `api-version=${encodeURIComponent(this.apiVersion)}`;
    this.tokenProvider = options.tokenProvider;
  }

  /** Current cached OAuth token, if one has been acquired. */
  getToken(): OAuthToken | undefined {
    return this.token;
  }

  /** Validated base origin, resolved once per client. */
  private origin(): string {
    let origin = this.cachedOrigin;
    if (origin === undefined) {
      const base = new URL(this.baseUrl);
      if (base.protocol !== "https:" && base.protocol !== "http:") {
        throw new Error(`Unsupported protocol: ${base.protocol}`);
      }
      origin = base.origin;
      this.cachedOrigin = origin;
    }
    return origin;
  }

  /**
   * Single-flight token acquisition. Concurrent callers share one in-flight
   * refresh promise, so a burst of requests never triggers a token stampede.
   */
  private async acquireToken(force: boolean): Promise<OAuthToken> {
    const provider = this.tokenProvider;
    if (!provider) {
      throw new Error("No token provider configured");
    }
    const cached = this.token;
    if (!force && cached && (cached.expiresAt === undefined || cached.expiresAt > Date.now())) {
      return cached;
    }
    if (this.inflightToken) {
      return this.inflightToken;
    }
    const pending = (async (): Promise<OAuthToken> => {
      try {
        const fresh = await provider.getToken();
        if (!fresh || typeof fresh.accessToken !== "string" || fresh.accessToken.length === 0) {
          throw new Error("Token provider returned an empty access token");
        }
        if (/[\r\n\u0000]/.test(fresh.accessToken)) {
          throw new Error("Invalid CRLF sequence in access token");
        }
        this.token = fresh;
        return fresh;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Token acquisition failed: ${redactSecrets(reason)}`);
      } finally {
        this.inflightToken = undefined;
      }
    })();
    this.inflightToken = pending;
    return pending;
  }

  /** Builds and validates the configured static headers exactly once. */
  private buildStaticHeaders(): Headers {
    const headers = new Headers();
    const configured = this.headers;
    for (const key of Object.keys(configured)) {
      const value = configured[key];
      if (value === undefined) {
        continue;
      }
      assertSafeHeader(key, value);
      headers.set(key, value);
    }
    return headers;
  }

  /** Cached headers for the common (no token provider) path: zero allocation per call. */
  private staticHeaders(json: boolean): Headers {
    if (json) {
      let headers = this.cachedJsonHeaders;
      if (headers === undefined) {
        headers = this.buildStaticHeaders();
        headers.set(CONTENT_TYPE, JSON_CONTENT_TYPE);
        this.cachedJsonHeaders = headers;
      }
      return headers;
    }
    let headers = this.cachedHeaders;
    if (headers === undefined) {
      headers = this.buildStaticHeaders();
      this.cachedHeaders = headers;
    }
    return headers;
  }

  private async authHeaders(json: boolean, forced: boolean): Promise<Headers> {
    const headers = this.buildStaticHeaders();
    const token = await this.acquireToken(forced);
    headers.set(AUTHORIZATION, `${token.tokenType ?? "Bearer"} ${token.accessToken}`);
    if (json) {
      headers.set(CONTENT_TYPE, JSON_CONTENT_TYPE);
    }
    return headers;
  }

  /**
   * Assembles the request URL by concatenation. The `api-version` prefix is
   * precomputed per client and the query parameters are read straight from the
   * caller input, so no `URL` object or query bag is allocated per call.
   */
  private buildUrl(path: string, input: RequestInput | undefined): string {
    let url = this.origin() + path + "?" + this.apiVersionQuery;
    if (input !== undefined) {
      url = appendQuery(url, "filter", input.filter);
      url = appendQuery(url, "expand", input.expand);
      url = appendQuery(url, "top", input.top);
    }
    return url;
  }

  private async send<T>(method: string, url: string, body?: unknown): Promise<T> {
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafePayload(body);
      payload = JSON.stringify(body);
    }
    const json = payload !== undefined;
    const useToken = this.tokenProvider !== undefined;
    let lastError: unknown;
    let authAttempts = 0;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = useToken ? await this.authHeaders(json, authAttempts > 0) : this.staticHeaders(json);
      const controller = new AbortController();
      const timer = this.timeoutMs > 0 ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (AUTH_STATUS.has(response.status) && useToken && authAttempts < this.maxAuthRetries) {
          authAttempts++;
          this.token = undefined;
          attempt--;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
          const backoff = this.baseDelayMs * 2 ** attempt;
          const wait =
            retryAfterMs === undefined
              ? Math.min(backoff, this.maxDelayMs)
              : Math.min(retryAfterMs > 0 ? retryAfterMs : backoff, this.maxDelayMs);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        const aborted = controller.signal.aborted;
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs));
          continue;
        }
        if (aborted) {
          throw new ApiError(`Request timed out after ${this.timeoutMs}ms`, 0, lastError);
        }
        if (error instanceof Error && !(error instanceof ApiError)) {
          throw new Error(redactSecrets(error.message));
        }
        throw error;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }
    }
    throw lastError ?? new Error("Request failed");
  }

  private async exists(url: string): Promise<boolean> {
    try {
      await this.send<undefined>("HEAD", url);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Generic dispatcher shared by every operation: path parameters are read from
   * the template, `filter`/`expand`/`top` become `$` query parameters, and a
   * `body` key (or the whole input for parameterless writes) is the JSON payload.
   */
  async request(method: string, template: string, input: RequestInput = {}): Promise<unknown> {
    const { parts, keys } = compilePath(template);
    let resolved = parts[0] ?? "";
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index] as string;
      resolved += sanitizePathParam(requireValue(key, input[key])) + (parts[index + 1] ?? "");
    }
    const path = normalizePath(resolved);
    const url = this.buildUrl(path, input);

    const body =
      "body" in input
        ? input.body
        : keys.length === 0 && (method === "POST" || method === "PUT" || method === "PATCH")
          ? input
          : undefined;
    if (method === "HEAD") {
      return this.exists(url);
    }
    return this.send<unknown>(method, url, body);
  }
}

const proto = ResourceManagementClient.prototype as unknown as Record<
  string,
  (input?: RequestInput) => Promise<unknown>
>;
for (const row of ROWS) {
  proto[row.name] = function (this: ResourceManagementClient, input?: RequestInput): Promise<unknown> {
    return this.request(row.method, row.path, input);
  };
}

export function createClient(options: ClientOptions = {}): ResourceManagementClient {
  return new ResourceManagementClient(options);
}
