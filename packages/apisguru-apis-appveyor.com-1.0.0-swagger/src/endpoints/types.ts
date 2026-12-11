export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface EndpointDescriptor {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}
