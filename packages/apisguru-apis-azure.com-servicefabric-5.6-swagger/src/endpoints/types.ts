/** One OpenAPI operation exposed by the SDK and the MCP server. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Compact table encoding: `"METHOD /path operationId"`.
 * Split at module load so the table stays a few short strings on disk.
 */
export function parseRows(rows: readonly string[]): readonly EndpointRow[] {
  return rows.map((row) => {
    const firstSpace = row.indexOf(" ");
    const secondSpace = row.indexOf(" ", firstSpace + 1);
    return {
      method: row.slice(0, firstSpace),
      path: row.slice(firstSpace + 1, secondSpace),
      operationId: row.slice(secondSpace + 1),
    };
  });
}

/** Names of the `{placeholders}` declared in an OpenAPI path template. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  const pattern = /\{([^}]+)\}/g;
  let match = pattern.exec(path);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
    match = pattern.exec(path);
  }
  return names;
}

/** `GetAadMetadata` -> `get_aad_metadata`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}
