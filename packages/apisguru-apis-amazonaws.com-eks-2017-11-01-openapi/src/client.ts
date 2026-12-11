/**
 * Zero-dependency TypeScript SDK for the Amazon Elastic Kubernetes Service
 * (EKS) API (2017-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is described by one compact row of
 * {@link SDK_ENDPOINTS} (`METHOD /path` plus its operationId) and dispatched by
 * a single generic transport, so the SDK stays small while covering 100% of
 * the operations in `specs/valid/apisguru-apis-amazonaws.com-eks-2017-11-01-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";
import { assertSafeHeaders, serializeJson } from "./security";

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

/** Configuration for {@link EksClient}. */
export interface EksClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EksApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "EksApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://eks.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Cluster name, `^[0-9A-Za-z][A-Za-z0-9\-_]*` between 1 and 100 characters. */
export type ClusterName = string;

/**
 * Every (method, path) pair exposed by this SDK.
 *
 * The table is the single source of truth: the client methods and the MCP
 * tools are both derived from it.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  [
    "POST /clusters/{name}/encryption-config/associate AssociateEncryptionConfig",
    "POST /clusters/{name}/identity-provider-configs/associate AssociateIdentityProviderConfig",
    "POST /clusters/{name}/addons CreateAddon",
    "GET /clusters/{name}/addons ListAddons",
    "POST /clusters CreateCluster",
    "GET /clusters ListClusters",
    "POST /clusters/{name}/fargate-profiles CreateFargateProfile",
    "GET /clusters/{name}/fargate-profiles ListFargateProfiles",
    "POST /clusters/{name}/node-groups CreateNodegroup",
    "GET /clusters/{name}/node-groups ListNodegroups",
    "DELETE /clusters/{name}/addons/{addonName} DeleteAddon",
    "GET /clusters/{name}/addons/{addonName} DescribeAddon",
    "DELETE /clusters/{name} DeleteCluster",
    "GET /clusters/{name} DescribeCluster",
    "DELETE /clusters/{name}/fargate-profiles/{fargateProfileName} DeleteFargateProfile",
    "GET /clusters/{name}/fargate-profiles/{fargateProfileName} DescribeFargateProfile",
    "DELETE /clusters/{name}/node-groups/{nodegroupName} DeleteNodegroup",
    "GET /clusters/{name}/node-groups/{nodegroupName} DescribeNodegroup",
    "DELETE /cluster-registrations/{name} DeregisterCluster",
    "GET /addons/configuration-schemas#addonName&addonVersion DescribeAddonConfiguration",
    "GET /addons/supported-versions DescribeAddonVersions",
    "POST /clusters/{name}/identity-provider-configs/describe DescribeIdentityProviderConfig",
    "GET /clusters/{name}/updates/{updateId} DescribeUpdate",
    "POST /clusters/{name}/identity-provider-configs/disassociate DisassociateIdentityProviderConfig",
    "GET /clusters/{name}/identity-provider-configs ListIdentityProviderConfigs",
    "GET /tags/{resourceArn} ListTagsForResource",
    "POST /tags/{resourceArn} TagResource",
    "GET /clusters/{name}/updates ListUpdates",
    "POST /clusters/{name}/updates UpdateClusterVersion",
    "POST /cluster-registrations RegisterCluster",
    "DELETE /tags/{resourceArn}#tagKeys UntagResource",
    "POST /clusters/{name}/addons/{addonName}/update UpdateAddon",
    "POST /clusters/{name}/update-config UpdateClusterConfig",
    "POST /clusters/{name}/node-groups/{nodegroupName}/update-config UpdateNodegroupConfig",
    "POST /clusters/{name}/node-groups/{nodegroupName}/update-version UpdateNodegroupVersion",
  ] as const
).map((row) => {
  const at = row.indexOf(" ");
  const after = row.indexOf(" ", at + 1);
  return {
    method: row.slice(0, at),
    path: row.slice(at + 1, after),
    operationId: row.slice(after + 1),
  };
});

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** One operation as accepted by {@link EksClient.invoke}. */
export interface InvokeOptions extends RequestOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: unknown;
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

/** Returns the endpoint row for `operationId`. */
function endpointFor(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/**
 * Client for the Amazon EKS API.
 *
 * Transport concerns (origin locking, header validation, payload limits,
 * timeouts, abort signals, retry with backoff) live in one place; every
 * operation is a single call into {@link EksClient.invoke}.
 */
export class EksClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EksClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://eks.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /**
   * Executes one operation of {@link SDK_ENDPOINTS}.
   *
   * `pathParams` fill the `{placeholder}` segments, `query` is appended as the
   * query string (fragment keys of the template are required), and `body` is
   * serialized as JSON.
   */
  invoke(operationId: string, options: InvokeOptions = {}): Promise<unknown> {
    const endpoint = endpointFor(operationId);
    return this.send(endpoint.method, endpoint.operationId, endpoint.path, options);
  }

  private async send(
    method: string,
    operationId: string,
    template: string,
    options: InvokeOptions
  ): Promise<unknown> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : serializeJson(options.body);
    const extraHeaders = options.headers ?? {};
    assertSafeHeaders(extraHeaders);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new EksApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof EksApiError) {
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
}

/** Creates a client with the given configuration. */
export function createClient(config: EksClientConfig = {}): EksClient {
  return new EksClient(config);
}
