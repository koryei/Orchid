export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Names of the `{placeholders}` of a path template, in order of appearance. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}
