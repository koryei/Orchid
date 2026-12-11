/** One OpenAPI operation: `[METHOD, path template, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Shared HTTP verbs used by the endpoint table. */
export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;

/** Extract the `{param}` names of a path template, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
