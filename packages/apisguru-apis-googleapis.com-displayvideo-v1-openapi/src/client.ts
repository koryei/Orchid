import { ENDPOINTS } from "./endpoints";
import type { Row } from "./endpoints/row";
import { pathParams } from "./endpoints/row";
import { request } from "./http";
import type { ApiResult, OrchidConfig, RequestOptions } from "./http";

export { OrchidError } from "./http";
export type { ApiResult, OrchidConfig, QueryValue, RequestOptions } from "./http";

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
  pathParams: string[];
}

export const SDK_ENDPOINTS: EndpointDescriptor[] = ENDPOINTS.map(
  (row: Row): EndpointDescriptor => ({
    method: row[0],
    path: row[1],
    operationId: row[2],
    pathParams: pathParams(row[1]),
  })
);

const BY_OPERATION_ID = new Map<string, Row>(ENDPOINTS.map((row) => [row[2], row]));

export interface OrchidClient {
  call<T>(operationId: string, options?: RequestOptions): Promise<ApiResult<T>>;
  request<T>(
    method: string,
    path: string,
    options?: RequestOptions
  ): Promise<ApiResult<T>>;
  readonly endpoints: EndpointDescriptor[];
}

export const createClient = (config: OrchidConfig = {}): OrchidClient => ({
  endpoints: SDK_ENDPOINTS,
  async request<T>(method: string, path: string, options: RequestOptions = {}) {
    return request<T>(config, method.toUpperCase(), path, options);
  },
  async call<T>(operationId: string, options: RequestOptions = {}) {
    const row = BY_OPERATION_ID.get(operationId);
    if (!row) throw new Error(`unknown operationId: ${operationId}`);
    return request<T>(config, row[0], row[1], options);
  },
});

export class DisplayVideoClient {
  private readonly client: OrchidClient;

  constructor(config: OrchidConfig = {}) {
    this.client = createClient(config);
  }

  get endpoints(): EndpointDescriptor[] {
    return this.client.endpoints;
  }

  call<T>(operationId: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
    return this.client.call<T>(operationId, options);
  }

  request<T>(method: string, path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
    return this.client.request<T>(method, path, options);
  }
}
