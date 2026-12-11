export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface Endpoint {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface EndpointParams {
  readonly [key: string]: string | number | boolean | undefined;
}

export interface RequestOptions {
  readonly pathParams?: EndpointParams;
  readonly query?: EndpointParams;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

export interface SdkResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
  json: <T>() => T;
}

export interface ClientConfig {
  readonly baseUrl: string;
  readonly headers?: Record<string, string>;
  readonly fetch?: typeof fetch;
  readonly maxRetries?: number;
  readonly retryDelayMs?: number;
}

export type Operation = (options?: RequestOptions) => Promise<SdkResponse>;

export interface SdkClient {
  request: (method: HttpMethod, path: string, options?: RequestOptions) => Promise<SdkResponse>;
  operations: Record<string, Operation>;
  call: (operationId: string, options?: RequestOptions) => Promise<SdkResponse>;
}
