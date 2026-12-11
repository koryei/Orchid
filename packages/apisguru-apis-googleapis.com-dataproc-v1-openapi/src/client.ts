import { operationKey } from "./naming.js";
import { ENDPOINT_TABLE } from "./endpoints/part-1.js";
import type { RequestOptions } from "./types.js";

export type { EndpointRow, Method, RequestOptions } from "./types.js";
export { ENDPOINT_TABLE } from "./endpoints/part-1.js";
export { operationKey, pathParamNames } from "./naming.js";

/** Manifest of every operation implemented by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINT_TABLE.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

/** Configuration for a Dataproc SDK client. */
export interface ClientConfig {
  /** API host, for example `https://dataproc.googleapis.com`. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization` when present. */
  accessToken?: string;
  /** API key sent as the `key` query parameter when present. */
  apiKey?: string;
  /** Custom `fetch` implementation, useful for tests and proxies. */
  fetch?: typeof globalThis.fetch;
}

/** Error thrown when the service answers with a non-2xx status. */
export class DataprocApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, message: string) {
    super(message);
    this.name = "DataprocApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://dataproc.googleapis.com";

/** Encodes one path value, keeping the `/` separators of Google resource names. */
function encodePathValue(value: string | number): string {
  return encodeURIComponent(String(value)).replace(/%2F/gi, "/");
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) return whole;
    return encodePathValue(value);
  });
}

function buildQuery(
  query: Record<string, string | number | boolean | null | undefined> | undefined,
  apiKey: string | undefined,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) continue;
    search.append(key, String(value));
  }
  if (apiKey) search.set("key", apiKey);
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

/**
 * Zero-dependency client speaking the Cloud Dataproc v1 REST API over `fetch`.
 * Every operation of the OpenAPI document is available both through
 * {@link DataprocClient.call} (by operationId) and as a generated method named
 * after the camel-cased operationId, for example `projectsRegionsJobsSubmit`.
 */
export class DataprocClient {
  private readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly fetchImpl: typeof globalThis.fetch;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = config.accessToken;
    this.apiKey = config.apiKey;
    this.fetchImpl = config.fetch ?? globalThis.fetch.bind(globalThis);
  }

  /** Performs one request against any Dataproc endpoint described by a row. */
  async request<T = unknown>(row: SdkEndpoint, options: RequestOptions = {}): Promise<T> {
    const path = fillPath(row.path, options.pathParams ?? {});
    const headers: Record<string, string> = { Accept: "application/json", ...(options.headers ?? {}) };
    if (this.accessToken) headers.Authorization = `Bearer ${this.accessToken}`;
    let body: string | undefined;
    if (options.body !== undefined) {
      body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
      if (!headers["Content-Type"]) headers["Content-Type"] = "application/json";
    }
    const init: RequestInit = { method: row.method, headers, signal: options.signal };
    if (body !== undefined) init.body = body;
    const url = `${this.baseUrl}${path}${buildQuery(options.query, this.apiKey)}`;
    const response = await this.fetchImpl(url, init);
    const text = await response.text();
    if (!response.ok) {
      throw new DataprocApiError(response.status, text, `${row.method} ${row.path} failed with ${response.status}`);
    }
    if (!text) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      return text as unknown as T;
    }
  }

  /** Calls an operation by its OpenAPI operationId. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const row = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!row) throw new Error(`unknown operationId: ${operationId}`);
    return this.request<T>(row, options);
  }
}

type GeneratedMethod = (this: DataprocClient, options?: RequestOptions) => Promise<unknown>;

const methodTargets = DataprocClient.prototype as unknown as Record<string, unknown>;
for (const row of ENDPOINT_TABLE) {
  const generated: GeneratedMethod = function callEndpoint(
    this: DataprocClient,
    options: RequestOptions = {},
  ): Promise<unknown> {
    return this.request(row, options);
  };
  methodTargets[operationKey(row.operationId)] = generated;
}

/** Names of the generated per-operation methods on {@link DataprocClient}. */
export const SDK_METHOD_NAMES: readonly string[] = ENDPOINT_TABLE.map((row) => operationKey(row.operationId));
