/** One OpenAPI operation: HTTP method, path template and operationId. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Table row before a missing operationId is derived from the path template. */
export type RawEndpointRow = readonly [method: string, path: string, operationId?: string];
