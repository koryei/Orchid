/**
 * One OpenAPI operation: [HTTP method, path template, operationId].
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/**
 * Extracts the `{Name}` path parameter names from a path template.
 */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}
