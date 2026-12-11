/**
 * Zero-dependency TypeScript SDK for the Azure Container Instance API
 * (`apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request input is validated against SSRF, path traversal, prototype
 * pollution, CRLF/header injection and auth-token leakage before it reaches
 * the network, and concurrent OAuth refreshes are coalesced into one call.
 */
import type {
  ClientOptions,
  ContainerExecRequest,
  ContainerExecResponse,
  ContainerGroup,
  ContainerGroupListResult,
  CachedImagesListResult,
  CapabilitiesListResult,
  EndpointSpec,
  FetchLike,
  ListLogsParams,
  Logs,
  OperationListResult,
  QueryValue,
  RequestOptions,
  Resource,
  UsageListResult,
} from "./types";

export * from "./types";

/** 100% of the operations defined in the ContainerInstance OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ContainerInstance/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
    operationId: "ContainerGroups_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/cachedImages",
    operationId: "ListCachedImages",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/capabilities",
    operationId: "ListCapabilities",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
    operationId: "ContainerGroupUsage_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
    operationId: "ContainerGroups_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
    operationId: "ContainerGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
    operationId: "ContainerGroups_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
    operationId: "ContainerGroups_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
    operationId: "ContainerGroups_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec",
    operationId: "Container_ExecuteCommand",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
    operationId: "Container_ListLogs",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/restart",
    operationId: "ContainerGroups_Restart",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/start",
    operationId: "ContainerGroups_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop",
    operationId: "ContainerGroups_Stop",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default",
    operationId: "ServiceAssociationLink_Delete",
  },
];

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SENSITIVE_KEYS: ReadonlySet<string> = new Set([
  "password",
  "secret",
  "token",
  "access_token",
  "refresh_token",
  "authorization",
  "storageaccountkey",
  "workspacekey",
  "securevalue",
]);
const MAX_QUERY_VALUE_LENGTH = 4096;
const MAX_TOKEN_LENGTH = 8192;
const MAX_PATH_LENGTH = 2048;
const MAX_JSON_DEPTH = 64;
const MAX_BODY_SNIPPET = 512;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Header names a caller may never override (host/origin spoofing). */
const RESERVED_HOST_HEADERS: ReadonlySet<string> = new Set([
  "host",
  "origin",
  "referer",
  "forwarded",
  "x-forwarded-host",
  "x-forwarded-for",
  "x-original-url",
  "x-rewrite-url",
]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Reject CRLF, NUL and other control characters used for header injection. */
function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a caller-supplied header name and value pair. */
function sanitizeHeaderPair(name: string, value: string): [string, string] {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  if (RESERVED_HOST_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Header override blocked: ${name}`);
  }
  return [name, sanitizeHeaderValue(value)];
}

/** Redact bearer tokens, passwords and API keys from any outgoing message. */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message
    .replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[REDACTED]")
    .replace(
      /("(?:password|secret|token|access_token|refresh_token|workspaceKey|storageAccountKey|Authorization)"\s*:\s*)"[^"]*"/gi,
      '$1"[REDACTED]"'
    );
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** Redact secrets inside a decoded JSON value (keys and embedded token strings). */
export function redactValue(value: unknown, secrets: readonly string[] = [], depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactValue(entry, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = "[REDACTED]";
        continue;
      }
      out[key] = redactValue(entry, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/** Strip prototype-polluting keys from a decoded JSON value. */
export function stripPollution(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripPollution(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      throw new Error("Prototype tampering rejected");
    }
    const out: Record<string, unknown> = Object.create(null);
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (POLLUTION_KEYS.has(key)) {
        continue;
      }
      out[key] = stripPollution(entry, depth + 1);
    }
    return out;
  }
  return value;
}

/** Detect raw path traversal, percent-encoded traversal and encoded slashes. */
export function assertSafePathValue(key: string, value: string): void {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  if (/[\\/]/.test(value)) {
    throw new Error(`Path parameter "${key}" must not contain path separators`);
  }
  let decoded = value;
  for (let i = 0; i < 3; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Path parameter "${key}" contains malformed percent-encoding`);
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (/[\\/]/.test(decoded) || decoded === "." || decoded === ".." || /\.\.[\\/]/.test(decoded)) {
    throw new Error(`Path traversal segment rejected in "${key}"`);
  }
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error(`Path parameter "${key}" contains control characters`);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (typeof value !== "string") {
    throw new Error(`Path parameter "${key}" must be a string`);
  }
  assertSafePathValue(key, value);
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

function parseBody(text: string, ok: boolean, secrets: readonly string[]): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    const snippet = redactSecrets(text.slice(0, MAX_BODY_SNIPPET), secrets);
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, snippet);
    }
    return snippet;
  }
  const clean = stripPollution(parsed);
  return ok ? clean : redactValue(clean, secrets);
}

/** Serialize a request body without ever emitting polluting keys. */
function serializeBody(body: unknown): string {
  return JSON.stringify(body, (key, value) => (POLLUTION_KEYS.has(key) ? undefined : value));
}

/**
 * Typed client for the Azure Container Instance management API.
 *
 * @example
 * const client = new ContainerInstanceClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listContainerGroups("subscription-id");
 */
export class ContainerInstanceClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = validateApiVersion(options.apiVersion ?? DEFAULT_API_VERSION);
    this.token = options.token === undefined ? undefined : validateToken(options.token);
    this.tokenProvider = options.tokenProvider;
    this.headers = validateHeaders(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.length === 0 || path.length > MAX_PATH_LENGTH || CONTROL_CHARS.test(path)) {
      throw new Error("Invalid request path");
    }
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected in query: ${key}`);
      }
      if (!/^[A-Za-z0-9._-]+$/.test(key)) {
        throw new Error(`Invalid query parameter name: ${key.slice(0, 64)}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_QUERY_VALUE_LENGTH) {
          throw new Error(`Query parameter "${key}" exceeds ${MAX_QUERY_VALUE_LENGTH} characters`);
        }
        if (CONTROL_CHARS.test(text)) {
          throw new Error(`Query parameter "${key}" contains control characters`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private async currentToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.token;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = this.tokenProvider().finally(() => {
        this.refreshInFlight = null;
      });
    }
    const refreshed = await this.refreshInFlight;
    return validateToken(refreshed);
  }

  /** `GET /providers/Microsoft.ContainerInstance/operations` - list the operations of the service. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.ContainerInstance/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups`. */
  async listContainerGroups(subscriptionId: string, options: RequestOptions = {}): Promise<ContainerGroupListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups", {
      subscriptionId,
    });
    return this.send<ContainerGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/cachedImages`. */
  async listCachedImages(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<CachedImagesListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/cachedImages",
      { subscriptionId, location }
    );
    return this.send<CachedImagesListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/capabilities`. */
  async listCapabilities(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<CapabilitiesListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/capabilities",
      { subscriptionId, location }
    );
    return this.send<CapabilitiesListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages`. */
  async listUsages(subscriptionId: string, location: string, options: RequestOptions = {}): Promise<UsageListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
      { subscriptionId, location }
    );
    return this.send<UsageListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups`. */
  async listContainerGroupsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroupListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ContainerGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../containerGroups/{containerGroupName}` - get one container group. */
  async getContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    return this.send<ContainerGroup>("GET", path, { signal: options.signal });
  }

  /** `PUT .../containerGroups/{containerGroupName}` - create or update a container group. */
  async createOrUpdateContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    body: ContainerGroup,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    return this.send<ContainerGroup>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../containerGroups/{containerGroupName}` - update container group tags. */
  async updateContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    body: Resource,
    options: RequestOptions = {}
  ): Promise<ContainerGroup> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    return this.send<ContainerGroup>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../containerGroups/{containerGroupName}` - delete a container group. */
  async deleteContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST .../containerGroups/{containerGroupName}/containers/{containerName}/exec`. */
  async executeCommand(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    containerName: string,
    body: ContainerExecRequest,
    options: RequestOptions = {}
  ): Promise<ContainerExecResponse> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec",
      { subscriptionId, resourceGroupName, containerGroupName, containerName }
    );
    return this.send<ContainerExecResponse>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../containerGroups/{containerGroupName}/containers/{containerName}/logs`. */
  async listLogs(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    containerName: string,
    params: ListLogsParams = {},
    options: RequestOptions = {}
  ): Promise<Logs> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
      { subscriptionId, resourceGroupName, containerGroupName, containerName }
    );
    return this.send<Logs>("GET", path, { query: { tail: params.tail }, signal: options.signal });
  }

  /** `POST .../containerGroups/{containerGroupName}/restart`. */
  async restartContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/restart",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST .../containerGroups/{containerGroupName}/start`. */
  async startContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/start",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST .../containerGroups/{containerGroupName}/stop`. */
  async stopContainerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    containerGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop",
      { subscriptionId, resourceGroupName, containerGroupName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `DELETE .../subnets/{subnetName}/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default`. */
  async deleteServiceAssociationLink(
    subscriptionId: string,
    resourceGroupName: string,
    virtualNetworkName: string,
    subnetName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default",
      { subscriptionId, resourceGroupName, virtualNetworkName, subnetName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : serializeBody(options.body);
    const token = await this.currentToken();
    const secrets: readonly string[] = token === undefined ? [] : [token];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, secrets);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Reject non-HTTP(S) schemes, embedded credentials and malformed hosts. */
function normalizeBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.hostname === "" || url.hostname.includes("@") || url.hostname.includes("/")) {
    throw new Error("Invalid base URL host");
  }
  return raw.endsWith("/") ? raw.slice(0, -1) : raw;
}

function validateApiVersion(value: string): string {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-[a-z0-9]+)?$/i.test(value)) {
    throw new Error("Invalid api-version");
  }
  return value;
}

function validateToken(value: string): string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_TOKEN_LENGTH) {
    throw new Error("Invalid auth token");
  }
  return sanitizeHeaderValue(value);
}

function validateHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    const [safeName, safeValue] = sanitizeHeaderPair(name, value);
    out[safeName] = safeValue;
  }
  return out;
}

/** Convenience factory mirroring `new ContainerInstanceClient(options)`. */
export function createClient(options: ClientOptions = {}): ContainerInstanceClient {
  return new ContainerInstanceClient(options);
}
