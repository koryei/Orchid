/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API (2018-02-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 *
 * Every operation is one row in the route table. A single generic request
 * implementation plus a prototype loop provides all 41 typed methods, which
 * keeps the bundle small.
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

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || UNSAFE_PATH_SEQUENCE.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

/**
 * Rejects prototype-polluting payloads and absurdly nested documents.
 * Iterative on purpose: a deeply nested hostile payload cannot overflow the stack.
 */
export function assertSafePayload(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    const { node, depth } = current;
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload nesting exceeds ${MAX_DEPTH} levels`);
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(node)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe payload key: ${key}`);
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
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

type QueryValue = string | number | boolean | undefined;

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
  private readonly tokenProvider: TokenProvider | undefined;
  private token: OAuthToken | undefined;
  private inflightToken: Promise<OAuthToken> | undefined;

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
    this.tokenProvider = options.tokenProvider;
  }

  /** Current cached OAuth token, if one has been acquired. */
  getToken(): OAuthToken | undefined {
    return this.token;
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

  private buildUrl(path: string, query: Record<string, QueryValue>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(`${base.origin}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async buildHeaders(payload: string | undefined, forced: boolean): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      assertSafeHeader(key, value);
      headers.set(key, value);
    }
    if (this.tokenProvider) {
      const token = await this.acquireToken(forced);
      headers.set("Authorization", `${token.tokenType ?? "Bearer"} ${token.accessToken}`);
    }
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(buildPath(template, pathParams), query);
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");
    let authAttempts = 0;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = await this.buildHeaders(payload, authAttempts > 0);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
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
        if (AUTH_STATUS.has(response.status) && this.tokenProvider && authAttempts < this.maxAuthRetries) {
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
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async exists(
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> = {}
  ): Promise<boolean> {
    try {
      await this.send<undefined>("HEAD", template, pathParams, query);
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
    const names = template.match(/\{([^}]+)\}/g) ?? [];
    const pathParams: Record<string, string> = {};
    for (const token of names) {
      const key = token.slice(1, -1);
      pathParams[key] = requireValue(key, input[key]);
    }
    const query: Record<string, QueryValue> = {};
    for (const key of QUERY_KEYS) {
      const value = input[key];
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[`$${key}`] = value;
      }
    }
    const body =
      "body" in input
        ? input.body
        : names.length === 0 && (method === "POST" || method === "PUT" || method === "PATCH")
          ? input
          : undefined;
    if (method === "HEAD") {
      return this.exists(template, pathParams, query);
    }
    return this.send<unknown>(method, template, pathParams, query, body);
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
