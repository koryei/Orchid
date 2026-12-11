/** One OpenAPI operation as a compact table row: `[method, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Path template parameters of an OpenAPI path, e.g. `/v2/user/catalogs/{storeId}`. */
export function pathParameters(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
