/**
 * A single OpenAPI operation row: [METHOD, path template, operationId].
 * Rows are kept as tuples so the whole table stays tiny in the bundled SDK.
 */
export type Row = readonly [method: string, path: string, operationId: string];

/** Extract `{name}` path parameters from a path template, in order. */
export const pathParams = (path: string): string[] => {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
};
