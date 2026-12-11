export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type HeaderMap = Record<string, string>;
export type QueryValue = string | number | boolean | undefined;

export interface EndpointDescriptor {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: HeaderMap;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

export interface ApiResult<T> {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly data: T;
}

export interface OrchidClientOptions {
  baseUrl?: string;
  token?: string;
  headers?: HeaderMap;
  fetch?: typeof fetch;
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}
