/** One OpenAPI operation: `[method, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Path template placeholders such as `{itemId}`, in declaration order. */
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
