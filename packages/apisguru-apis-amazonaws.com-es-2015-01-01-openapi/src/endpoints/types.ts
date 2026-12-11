/** One OpenAPI operation described as a compact table row. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
}

/** Extract the `{Name}` path template parameters of a path. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  const re = /\{([^}]+)\}/g;
  let match = re.exec(path);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined) names.push(name);
    match = re.exec(path);
  }
  return names;
}
