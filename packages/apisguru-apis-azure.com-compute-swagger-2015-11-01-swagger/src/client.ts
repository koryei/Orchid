/**
 * Zero-dependency TypeScript SDK for the Azure Compute convenience API
 * (`ComputeManagementConvenienceClient`, api-version 2015-11-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template of the single Compute convenience operation. */
const QUICK_CREATE_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}";

/** The single operation defined by the Compute convenience OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "PUT",
    path: QUICK_CREATE_PATH,
    operationId: "VirtualMachines_QuickCreate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Reference to a template identified by URI. */
export interface TemplateLink {
  readonly uri?: string;
}

/** Reference to a deployment parameters document. */
export interface ParametersLink {
  readonly uri: string;
  readonly contentVersion?: string;
}

/** Value wrapper for one deployment parameter. */
export interface ParameterValue<T> {
  readonly value: T;
}

/** Parameters consumed by the quick-create virtual machine template. */
export interface DeploymentParameters {
  readonly adminPassword?: ParameterValue<string>;
  readonly adminUsername?: ParameterValue<string>;
  readonly dnsLabelPrefix?: ParameterValue<string>;
  readonly osVersion?: ParameterValue<"12.04.5-LTS" | "14.04.2-LTS" | "15.10">;
}

/** Properties of a deployment request. */
export interface DeploymentProperties {
  readonly mode: "Incremental";
  readonly templateLink: TemplateLink;
  readonly parameters?: DeploymentParameters;
}

/** Deployment operation parameters. */
export interface Deployment {
  readonly properties?: DeploymentProperties;
}

/** Deployment dependency information. */
export interface BasicDependency {
  readonly id?: string;
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** Deployment dependency information with resolved dependencies. */
export interface Dependency extends BasicDependency {
  readonly dependsOn?: readonly BasicDependency[];
}

/** Resource type managed by a resource provider. */
export interface ProviderResourceType {
  readonly apiVersions?: readonly string[];
  readonly locations?: readonly string[];
  readonly properties?: Readonly<Record<string, string>>;
  readonly resourceType?: string;
}

/** Resource provider information. */
export interface Provider {
  readonly id?: string;
  readonly namespace?: string;
  readonly registrationState?: string;
  readonly resourceTypes?: readonly ProviderResourceType[];
}

/** Properties of a completed deployment. */
export interface DeploymentPropertiesExtended {
  readonly correlationId?: string;
  readonly dependencies?: readonly Dependency[];
  readonly mode?: "Incremental" | "Complete";
  readonly outputs?: Readonly<Record<string, unknown>>;
  readonly parameters?: Readonly<Record<string, unknown>>;
  readonly parametersLink?: ParametersLink;
  readonly providers?: readonly Provider[];
  readonly provisioningState?: string;
  readonly template?: Readonly<Record<string, unknown>>;
  readonly templateLink?: TemplateLink;
  readonly timestamp?: string;
}

/** Deployment information returned by the service. */
export interface DeploymentExtended {
  readonly name: string;
  readonly id?: string;
  readonly properties?: DeploymentPropertiesExtended;
}

/** Constructor options for {@link ComputeClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-11-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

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

/** Parameters accepted by {@link ComputeClient.quickCreateVirtualMachine}. */
export interface QuickCreateParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly deploymentName: string;
  readonly deployment: Deployment;
}

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2015-11-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Path traversal segment rejected for ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Compute convenience API.
 *
 * @example
 * const client = new ComputeClient({ token: process.env.AZURE_TOKEN });
 * const deployment = await client.quickCreateVirtualMachine({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "my-rg",
 *   deploymentName: "simple-linux-vm",
 *   deployment: { properties: { mode: "Incremental", templateLink: { uri: templateUri } } },
 * });
 */
export class ComputeClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly headers: Readonly<Record<string, string>>;
  private readonly token: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`
   *
   * Creates a named template deployment using a template. Long-running on the
   * service side: Azure answers `200` or `201` with the deployment resource.
   */
  async quickCreateVirtualMachine(
    params: QuickCreateParams,
    options: RequestOptions = {}
  ): Promise<DeploymentExtended> {
    const path = fillPath(QUICK_CREATE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      deploymentName: params.deploymentName,
    });
    const result = await this.sendRaw("PUT", path, {
      body: params.deployment,
      signal: options.signal,
    });
    return result.data as DeploymentExtended;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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

/** Convenience factory mirroring `new ComputeClient(options)`. */
export function createClient(options: ClientOptions = {}): ComputeClient {
  return new ComputeClient(options);
}
