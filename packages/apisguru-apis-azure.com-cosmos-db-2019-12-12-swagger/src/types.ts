export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";

export type EndpointRow = [HttpMethod, string, string];

export interface Endpoint {
  method: HttpMethod;
  path: string;
  operationId: string;
}
