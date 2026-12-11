/** One OpenAPI operation as a compact tuple: `[METHOD, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];
