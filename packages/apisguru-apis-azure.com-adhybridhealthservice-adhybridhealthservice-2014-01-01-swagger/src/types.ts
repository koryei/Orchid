/** Shared types for the ADHybridHealthService SDK and MCP server. */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** One compact row of the endpoint table: [method, path, operationId]. */
export type EndpointRow = readonly [HttpMethod, string, string];

/** A fully described OpenAPI operation. */
export interface EndpointSpec {
  method: HttpMethod;
  path: string;
  operationId: string;
}

export type QueryValue = string | number | boolean;

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  token?: string;
  headers?: Record<string, string>;
}

export interface ApiResponse<T> {
  status: number;
  ok: boolean;
  data: T;
  headers: Headers;
}
