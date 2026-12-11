/**
 * Shared shape of one table row describing an OpenAPI operation.
 *
 * Rows are intentionally terse tuples so the generated tables stay small and
 * the minified SDK bundle stays far below the 15 KB gzipped budget.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Extract the ordered, de-duplicated `{name}` path parameter names of a path. */
export function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && name.length > 0 && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
