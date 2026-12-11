export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD" | "OPTIONS";

export type EndpointRow = readonly [method: HttpMethod, path: string, operationId: string];
