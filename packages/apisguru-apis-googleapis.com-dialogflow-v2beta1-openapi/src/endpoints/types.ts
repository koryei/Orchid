/** One OpenAPI operation encoded compactly as `[METHOD, path, operationId]`. */
export type EndpointTuple = readonly [method: string, path: string, operationId: string];

/** Extract the `{name}` path parameter names of an OpenAPI path template. */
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
