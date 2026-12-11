export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

export interface EndpointRow {
  method: HttpMethod;
  path: string;
  operationId: string;
}

export interface RequestOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ClientConfig {
  baseUrl?: string;
  token?: string;
  apiVersion?: string;
  fetch?: typeof fetch;
}

export interface SdkResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T | null;
}
