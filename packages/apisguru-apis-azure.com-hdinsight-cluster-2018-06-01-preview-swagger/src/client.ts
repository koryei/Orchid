/**
 * Zero-dependency TypeScript SDK for the Azure HDInsight cluster management
 * REST surface (api-version 2018-06-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

const API_VERSION = "2018-06-01-preview";
const DEFAULT_BASE_URL = "https://management.azure.com";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const CLUSTER_COLLECTION = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters`;
const CLUSTER = `${CLUSTER_COLLECTION}/{clusterName}`;

export type QueryValue = string | number | boolean;
export type QueryParams = Record<string, QueryValue | QueryValue[] | undefined>;
export type HeaderParams = Record<string, string | undefined>;

export interface CallOptions {
  path: Record<string, string | number>;
  query?: QueryParams;
  headers?: HeaderParams;
  body?: unknown;
}

export interface EndpointDefinition {
  method: string;
  path: string;
  operationId: string;
}

/** Every (METHOD, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "GET",
    path: `${SUBSCRIPTION}/providers/Microsoft.HDInsight/clusters`,
    operationId: "Clusters_List",
  },
  { method: "GET", path: CLUSTER_COLLECTION, operationId: "Clusters_ListByResourceGroup" },
  { method: "DELETE", path: CLUSTER, operationId: "Clusters_Delete" },
  { method: "GET", path: CLUSTER, operationId: "Clusters_Get" },
  { method: "PATCH", path: CLUSTER, operationId: "Clusters_Update" },
  { method: "PUT", path: CLUSTER, operationId: "Clusters_Create" },
  {
    method: "POST",
    path: `${CLUSTER}/getGatewaySettings`,
    operationId: "Clusters_GetGatewaySettings",
  },
  {
    method: "POST",
    path: `${CLUSTER}/roles/{roleName}/resize`,
    operationId: "Clusters_Resize",
  },
  {
    method: "POST",
    path: `${CLUSTER}/rotatediskencryptionkey`,
    operationId: "Clusters_RotateDiskEncryptionKey",
  },
  {
    method: "POST",
    path: `${CLUSTER}/updateGatewaySettings`,
    operationId: "Clusters_UpdateGatewaySettings",
  },
] as const satisfies readonly EndpointDefinition[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];
export type OperationId = SdkEndpoint["operationId"];

/** Path parameters for operations scoped to a subscription. */
export type SubscriptionPath = { subscriptionId: string | number };

/** Path parameters for operations scoped to a resource group. */
export type ResourceGroupPath = SubscriptionPath & { resourceGroupName: string | number };

/** Path parameters for operations scoped to a single cluster. */
export type ClusterPath = ResourceGroupPath & { clusterName: string | number };

/** Path parameters for operations scoped to a cluster role. */
export type ClusterRolePath = ClusterPath & { roleName: string };

/** Exact path parameter shape required by each operation. */
export interface OperationPaths {
  Clusters_List: SubscriptionPath;
  Clusters_ListByResourceGroup: ResourceGroupPath;
  Clusters_Delete: ClusterPath;
  Clusters_Get: ClusterPath;
  Clusters_Update: ClusterPath;
  Clusters_Create: ClusterPath;
  Clusters_GetGatewaySettings: ClusterPath;
  Clusters_Resize: ClusterRolePath;
  Clusters_RotateDiskEncryptionKey: ClusterPath;
  Clusters_UpdateGatewaySettings: ClusterPath;
}

export interface TypedCallOptions<K extends OperationId> {
  path: OperationPaths[K];
  query?: QueryParams;
  headers?: HeaderParams;
  body?: unknown;
}

export interface SdkResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T | undefined;
  text: string;
}

export class SdkError extends Error {
  readonly status: number;
  readonly retryAfter: number | null;
  readonly body: string;

  constructor(message: string, status: number, retryAfter: number | null, body: string) {
    super(message);
    this.name = "SdkError";
    this.status = status;
    this.retryAfter = retryAfter;
    this.body = body;
  }
}

export interface ClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  token?: string | (() => string | Promise<string>);
  headers?: HeaderParams;
  fetch?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseMs?: number;
}

export type SdkCall = <K extends OperationId>(
  operationId: K,
  options: TypedCallOptions<K>
) => Promise<SdkResponse>;

export type SdkMethods = {
  [K in OperationId]: (options: TypedCallOptions<K>) => Promise<SdkResponse>;
};

export type Client = SdkMethods & {
  call: SdkCall;
  dispatch: (operationId: OperationId, options: CallOptions) => Promise<SdkResponse>;
  endpoint: (operationId: OperationId) => SdkEndpoint;
};

const parseBody = (text: string, contentType: string | null): unknown => {
  if (!text) return undefined;
  if (contentType && contentType.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
};

const retryAfterSeconds = (header: string | null): number | null => {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(header);
  if (!Number.isNaN(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1000));
  return null;
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const applyHeaders = (target: Headers, source: HeaderParams | undefined): void => {
  if (!source) return;
  for (const name of Object.keys(source)) {
    const value = source[name];
    if (value !== undefined) target.set(name, value);
  }
};

export function createClient(config: ClientConfig = {}): Client {
  const fetcher = config.fetch ?? fetch;
  const baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const apiVersion = config.apiVersion ?? API_VERSION;
  const timeoutMs = config.timeoutMs ?? 30_000;
  const maxRetries = config.maxRetries ?? 2;
  const retryBaseMs = config.retryBaseMs ?? 250;
  const index = new Map<string, SdkEndpoint>(
    SDK_ENDPOINTS.map((entry) => [entry.operationId, entry] as const)
  );

  let tokenPromise: Promise<string> | null = null;

  const resolveToken = (): Promise<string> => {
    const source = config.token;
    if (typeof source === "string") return Promise.resolve(source);
    if (!source) return Promise.resolve("");
    if (!tokenPromise) {
      tokenPromise = Promise.resolve()
        .then(() => source())
        .finally(() => {
          tokenPromise = null;
        });
    }
    return tokenPromise;
  };

  const buildUrl = (template: string, options: CallOptions): string => {
    const pathname = template.replace(/\{([^}]+)\}/g, (match: string, name: string): string => {
      const value = options.path[name];
      if (value === undefined || value === null || value === "") {
        throw new SdkError(`Missing path parameter "${name}" for ${template}`, 0, null, "");
      }
      return encodeURIComponent(String(value));
    });
    const search = new URLSearchParams();
    const query = options.query ?? {};
    for (const name of Object.keys(query).sort()) {
      const value = query[name];
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) search.append(name, String(item));
      } else {
        search.append(name, String(value));
      }
    }
    if (!search.has("api-version")) search.set("api-version", apiVersion);
    const queryString = search.toString();
    return `${baseUrl}${pathname}${queryString ? `?${queryString}` : ""}`;
  };

  const delayFor = (header: string | null, attempt: number): number => {
    const seconds = retryAfterSeconds(header);
    if (seconds !== null) return Math.min(seconds * 1000, 60_000);
    const jitter = 0.7 + Math.random() * 0.3;
    return Math.round(retryBaseMs * 2 ** attempt * jitter);
  };

  const execute = async (
    method: string,
    template: string,
    options: CallOptions
  ): Promise<SdkResponse> => {
    const url = buildUrl(template, options);
    const headers = new Headers();
    applyHeaders(headers, config.headers);
    applyHeaders(headers, options.headers);
    const token = await resolveToken();
    if (token) headers.set("authorization", `Bearer ${token}`);
    if (options.body !== undefined && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          init.body =
            typeof options.body === "string" ? options.body : JSON.stringify(options.body);
        }
        const response = await fetcher(url, init);
        const text = await response.text();
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503;
        if (retryable && attempt < maxRetries) {
          attempt += 1;
          await sleep(delayFor(response.headers.get("retry-after"), attempt));
          continue;
        }
        if (!response.ok) {
          throw new SdkError(
            `HTTP ${response.status} for ${method} ${template}`,
            response.status,
            retryAfterSeconds(response.headers.get("retry-after")),
            text
          );
        }
        return {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
          data: parseBody(text, response.headers.get("content-type")),
        };
      } catch (error) {
        if (error instanceof SdkError) throw error;
        if (error instanceof Error && error.name === "AbortError") {
          throw new SdkError(
            `Request timed out after ${timeoutMs}ms: ${method} ${url}`,
            0,
            null,
            ""
          );
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  };

  const endpoint = (operationId: OperationId): SdkEndpoint => {
    const found = index.get(operationId);
    if (!found) throw new SdkError(`Unknown operation "${operationId}"`, 0, null, "");
    return found;
  };

  const dispatch = (operationId: OperationId, options: CallOptions): Promise<SdkResponse> => {
    const found = endpoint(operationId);
    return execute(found.method, found.path, options);
  };

  const call: SdkCall = <K extends OperationId>(
    operationId: K,
    options: TypedCallOptions<K>
  ): Promise<SdkResponse> => dispatch(operationId, options);

  const methods = Object.fromEntries(
    SDK_ENDPOINTS.map((entry) => [
      entry.operationId,
      (options: CallOptions) => dispatch(entry.operationId, options),
    ])
  ) as unknown as SdkMethods;

  return Object.assign(methods, { call, dispatch, endpoint });
}
