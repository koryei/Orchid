/** One row of the generated endpoint table: `[method, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Method names understood by the generic request function. */
export const HTTP_METHODS: readonly string[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
