/**
 * Zero-dependency TypeScript SDK for Azure Network DDoS Custom Policies.
 *
 * Talks to Azure Resource Manager using only Web Standards: fetch, URL,
 * URLSearchParams, Headers and AbortController. Every operation of the
 * 2018-12-01 ddosCustomPolicy OpenAPI document is exposed as a typed method
 * and listed in {@link SDK_ENDPOINTS}.
 */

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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Path parameters shared by every DDoS custom policy operation. */
export interface PolicyPathParams {
  subscriptionId: string;
  resourceGroupName: string;
  ddosCustomPolicyName: string;
}

/** Configuration for {@link DdosCustomPolicyClient}. */
export interface DdosCustomPolicyClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error body returned by Azure Resource Manager. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

/** Error envelope returned by Azure Resource Manager. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Reference to another subresource. */
export interface SubResource {
  id?: string;
}

/** Tags object accepted by the patch operation. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Protocol-specific DDoS policy customization parameters. */
export interface ProtocolCustomSettingsFormat {
  protocol?: "Tcp" | "Udp" | "Syn";
  sourceRateOverride?: string;
  triggerRateOverride?: string;
  triggerSensitivityOverride?: "Relaxed" | "Low" | "Default" | "High";
}

/** DDoS custom policy properties. */
export interface DdosCustomPolicyPropertiesFormat {
  protocolCustomSettings?: ProtocolCustomSettingsFormat[];
  provisioningState?: string;
  publicIPAddresses?: SubResource[];
  resourceGuid?: string;
}

/** A DDoS custom policy in a resource group. */
export interface DdosCustomPolicy {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: DdosCustomPolicyPropertiesFormat;
}

/** Error thrown for every non-2xx response. */
export class DdosApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "DdosApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2018-12-01";

/** Resource path template shared by all four operations of the document. */
export const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";

/** Every operation identifier of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "DdosCustomPolicies_Delete",
  "DdosCustomPolicies_Get",
  "DdosCustomPolicies_UpdateTags",
  "DdosCustomPolicies_CreateOrUpdate",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "DELETE", path: POLICY_PATH, operationId: "DdosCustomPolicies_Delete" },
  { method: "GET", path: POLICY_PATH, operationId: "DdosCustomPolicies_Get" },
  { method: "PATCH", path: POLICY_PATH, operationId: "DdosCustomPolicies_UpdateTags" },
  { method: "PUT", path: POLICY_PATH, operationId: "DdosCustomPolicies_CreateOrUpdate" },
];

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

/**
 * Replaces `{name}` placeholders of an OpenAPI path template with
 * percent-encoded parameter values, refusing missing values.
 */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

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

/** Appends defined query parameters to a path, preserving any fragment. */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body === null || typeof body !== "object" || !("error" in body)) {
    return undefined;
  }
  const inner = (body as { error?: unknown }).error;
  if (inner === null || typeof inner !== "object" || !("code" in inner)) {
    return undefined;
  }
  const code = (inner as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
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
 * Client for the Azure Network DDoS custom policy API.
 *
 * Origin locking, timeouts, abort signals and retry with backoff live in one
 * place so each endpoint method stays a thin typed wrapper.
 */
export class DdosCustomPolicyClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DdosCustomPolicyClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.defaultHeaders = {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Expands the shared resource path with the given identifiers. */
  buildPath(params: PolicyPathParams): string {
    return expandPath(POLICY_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      ddosCustomPolicyName: params.ddosCustomPolicyName,
    });
  }

  /** Resolves a path against the ARM origin and adds the `api-version` query. */
  buildUrl(path: string, apiVersion?: string): string {
    const version = apiVersion ?? this.apiVersion;
    return resolveSameOrigin(this.baseUrl, appendQuery(path, { "api-version": version }));
  }

  private async send(
    method: string,
    operationId: string,
    path: string,
    body: unknown,
    options?: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, options?.apiVersion);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new DdosApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DdosApiError || external?.aborted === true) {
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

  /** Deletes the specified DDoS custom policy. */
  async delete(params: PolicyPathParams, options?: RequestOptions): Promise<void> {
    await this.send(
      "DELETE",
      "DdosCustomPolicies_Delete",
      this.buildPath(params),
      undefined,
      options
    );
  }

  /** Gets information about the specified DDoS custom policy. */
  async get(params: PolicyPathParams, options?: RequestOptions): Promise<DdosCustomPolicy> {
    const body = await this.send(
      "GET",
      "DdosCustomPolicies_Get",
      this.buildPath(params),
      undefined,
      options
    );
    return body as DdosCustomPolicy;
  }

  /** Updates the tags of the specified DDoS custom policy. */
  async updateTags(
    params: PolicyPathParams,
    parameters: TagsObject,
    options?: RequestOptions
  ): Promise<DdosCustomPolicy> {
    const body = await this.send(
      "PATCH",
      "DdosCustomPolicies_UpdateTags",
      this.buildPath(params),
      parameters,
      options
    );
    return body as DdosCustomPolicy;
  }

  /** Creates or updates a DDoS custom policy. */
  async createOrUpdate(
    params: PolicyPathParams,
    parameters: DdosCustomPolicy,
    options?: RequestOptions
  ): Promise<DdosCustomPolicy> {
    const body = await this.send(
      "PUT",
      "DdosCustomPolicies_CreateOrUpdate",
      this.buildPath(params),
      parameters,
      options
    );
    return body as DdosCustomPolicy;
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: DdosCustomPolicyClientConfig = {}
): DdosCustomPolicyClient {
  return new DdosCustomPolicyClient(config);
}
