/** One row of the generated endpoint table: [METHOD, path, operationId]. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Path parameter names declared in an OpenAPI path template, in order. */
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
