/** HTTP methods exercised by the Azure VirtualWAN API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * One OpenAPI operation encoded as a compact table row:
 * `[method, path template, operationId, sendsRequestBody]`.
 */
export type EndpointRow = readonly [HttpMethod, string, string, 0 | 1];
