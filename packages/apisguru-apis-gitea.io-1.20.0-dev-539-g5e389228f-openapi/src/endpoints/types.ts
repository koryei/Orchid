/**
 * Shared row type for the table-driven Gitea API description.
 *
 * Every OpenAPI operation is one compact row: `[METHOD, path, operationId]`.
 * The SDK and the MCP server both derive their catalogues from these rows.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Extract `{name}` path parameters from an OpenAPI path template. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
