/** One OpenAPI operation as a compact table row. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Names of the `{parameter}` segments of a path template, in order. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
