import { ENDPOINTS } from "./endpoints";
import type { ClientConfig, RequestOptions, SDKEndpoint } from "./types";

export const DEFAULT_BASE_URL = "https://datacatalog.googleapis.com";

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRY_STATUSES = new Set([429, 502, 503, 504]);

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const encodePath = (path: string, params: Record<string, string | number>): string =>
  path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value)).replace(/%2F/g, "/");
  });

const buildQuery = (query: RequestOptions["query"]): string => {
  if (!query) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, item);
    } else {
      search.append(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
};

const safeJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const segment = (operationId: string): string => operationId.split(".").pop() ?? operationId;

export class DataCatalogClient {
  readonly baseUrl: string;
  private readonly config: ClientConfig;
  private readonly fetchImpl: typeof fetch;

  constructor(config: ClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = config.fetch ?? fetch;
  }

  private async authHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = { ...(this.config.headers ?? {}) };
    const token = this.config.accessToken;
    if (typeof token === "function") {
      headers.Authorization = `Bearer ${await token()}`;
    } else if (typeof token === "string") {
      headers.Authorization = `Bearer ${token}`;
    }
    if (this.config.apiKey) headers["X-Goog-Api-Key"] = this.config.apiKey;
    return headers;
  }

  async request(method: string, path: string, options: RequestOptions = {}): Promise<unknown> {
    const url = `${this.baseUrl}${encodePath(path, options.pathParams ?? {})}${buildQuery(options.query)}`;
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(await this.authHeaders()),
      ...(options.headers ?? {}),
    };
    let payload: string | undefined;
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(options.body);
    }
    const retries = Math.max(0, this.config.retries ?? 2);
    const baseDelay = this.config.retryDelayMs ?? 100;
    let attempt = 0;
    for (;;) {
      const response = await this.fetchImpl(url, {
        method,
        headers,
        body: payload,
        signal: options.signal,
      });
      if (RETRY_STATUSES.has(response.status) && attempt < retries) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const waitMs =
          Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : baseDelay * 2 ** attempt;
        attempt += 1;
        await sleep(waitMs);
        continue;
      }
      const text = await response.text();
      const parsed: unknown = text === "" ? undefined : safeJson(text);
      if (!response.ok) {
        const message =
          typeof parsed === "object" && parsed !== null && "error" in parsed
            ? String((parsed as { error: unknown }).error)
            : `request failed with status ${response.status}`;
        throw new ApiError(response.status, message, parsed);
      }
      return parsed;
    }
  }
}

export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINTS.map((e) => ({
  method: e.method,
  path: e.path,
  operationId: e.operationId,
}));

export type EndpointMethod = (
  client: DataCatalogClient,
  args?: RequestOptions
) => Promise<unknown>;

const methods: Record<string, EndpointMethod> = {};
for (const endpoint of ENDPOINTS) {
  methods[`${segment(endpoint.operationId)}_${endpoint.method.toLowerCase()}`] = (
    client,
    args = {}
  ) => client.request(endpoint.method, endpoint.path, args);
}

export const ENDPOINT_METHODS: Record<string, EndpointMethod> = methods;

export const callEndpoint = (
  client: DataCatalogClient,
  operationId: string,
  method: string,
  options: RequestOptions = {}
): Promise<unknown> => {
  const endpoint = ENDPOINTS.find((e) => e.operationId === operationId && e.method === method);
  if (!endpoint) throw new Error(`unknown endpoint: ${method} ${operationId}`);
  return client.request(endpoint.method, endpoint.path, options);
};
