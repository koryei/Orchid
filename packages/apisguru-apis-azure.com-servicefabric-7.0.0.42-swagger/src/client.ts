import { ENDPOINT_TABLE } from "./endpoints/index";

/** A single OpenAPI operation exposed by the SDK manifest. */
export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** 100% of the operations defined by the Service Fabric OpenAPI specification. */
export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export type PathParams = Record<string, string | number>;
export type QueryParams = Record<string, string | number | boolean | null | undefined>;

/** Options accepted by every generated operation method. */
export interface RequestOptions {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
  maxRetries?: number;
}

/** Normalized response wrapper returned by every SDK call. */
export interface SDKResponse {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
  json: () => unknown;
}

/** Construction options for {@link ServiceFabricClient}. */
export interface ClientOptions {
  baseUrl: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

export const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

function encodePath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, rawName: string) => {
    const name = rawName.trim();
    const value = params ? params[name] : undefined;
    if (value === undefined) {
      throw new Error(`missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  if (!query) return;
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined || value === null) continue;
    url.searchParams.append(key, String(value));
  }
}

function retryDelayMs(attempt: number, headers: Headers): number {
  const retryAfter = headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 30_000);
  }
  return Math.min(100 * 2 ** attempt, 5_000);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readResponse(res: Response): Promise<SDKResponse> {
  const text = await res.text();
  return {
    status: res.status,
    ok: res.ok,
    headers: res.headers,
    text,
    json: () => (text.length > 0 ? JSON.parse(text) : undefined),
  };
}

/** Zero-dependency client for the Azure Service Fabric REST APIs. */
export class ServiceFabricClient {
  readonly baseUrl: string;
  readonly operations: Record<string, (options?: RequestOptions) => Promise<SDKResponse>>;
  private readonly defaultHeaders: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.defaultHeaders = { accept: "application/json", ...options.headers };
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.fetchImpl = options.fetchImpl ?? fetch;
    const operations: Record<string, (options?: RequestOptions) => Promise<SDKResponse>> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      operations[endpoint.operationId] = (requestOptions?: RequestOptions) =>
        this.request(endpoint, requestOptions);
    }
    this.operations = operations;
  }

  /** Invoke one endpoint from the manifest. */
  async request(endpoint: SDKEndpoint, options: RequestOptions = {}): Promise<SDKResponse> {
    const url = new URL(this.baseUrl + encodePath(endpoint.path, options.pathParams));
    appendQuery(url, options.query);
    const headers = new Headers({ ...this.defaultHeaders, ...options.headers });
    const hasBody = options.body !== undefined;
    const init: RequestInit = { method: endpoint.method, headers };
    if (hasBody) {
      headers.set("content-type", "application/json");
      init.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
    }
    const maxRetries = options.maxRetries ?? this.maxRetries;
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const response = await this.fetchImpl(url.toString(), { ...init, signal: controller.signal });
        if (RETRYABLE_STATUS.includes(response.status) && attempt < maxRetries) {
          const delay = retryDelayMs(attempt, response.headers);
          await response.text();
          await sleep(delay);
          continue;
        }
        return await readResponse(response);
      } catch (error) {
        lastError = error;
        if (attempt >= maxRetries) break;
        await sleep(retryDelayMs(attempt, new Headers()));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("request failed");
  }

  /** Invoke an endpoint by its operationId. */
  async call(operationId: string, options: RequestOptions = {}): Promise<SDKResponse> {
    const endpoint = SDK_ENDPOINTS.find((candidate) => candidate.operationId === operationId);
    if (!endpoint) throw new Error(`unknown operationId "${operationId}"`);
    return this.request(endpoint, options);
  }
}

export function createClient(options: ClientOptions): ServiceFabricClient {
  return new ServiceFabricClient(options);
}
