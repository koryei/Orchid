/** One OpenAPI operation: `[METHOD, path template, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Extract the `{name}` path parameter names of a path template. */
export function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
