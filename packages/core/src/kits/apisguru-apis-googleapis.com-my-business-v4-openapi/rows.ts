/**
 * Compact endpoint table shared by the SDK manifest and the MCP catalogue.
 *
 * One operation is one row string, `"<tool> <METHOD> <path template>
 * <operationId> [q1,q2]"`, so the 50 operations of the API are 50 short lines
 * instead of 50 hand-written methods and 50 hand-written Zod schemas. Path
 * parameters are the `{placeholders}` of the template and the trailing
 * comma-separated list names the query parameters.
 */

/** One endpoint row. */
export interface McpRow {
  /** MCP tool name. */
  readonly toolName: string;
  /** HTTP method. */
  readonly method: string;
  /** Path template. */
  readonly path: string;
  /** OpenAPI operation id. */
  readonly operationId: string;
  /** Query parameter names. */
  readonly query: readonly string[];
}

/** Parses one row string. */
export function parseRow(line: string): McpRow {
  const [toolName = "", method = "", path = "", operationId = "", query = ""] = line.split(" ");
  if (toolName.length === 0 || method.length === 0 || path.length === 0 || operationId.length === 0) {
    throw new Error(`Malformed endpoint row: ${line}`);
  }
  return { toolName, method, path, operationId, query: query.length === 0 ? [] : query.split(",") };
}

/** Parses every row of a table. */
export function parseRows(lines: readonly string[]): McpRow[] {
  return lines.map(parseRow);
}

/** `{name}` / `{parent}` placeholders of a path template, in template order. */
export function pathNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Projects rows onto the endpoint manifest the SDK and the parity gate read. */
export function endpointSpecs(rows: readonly McpRow[]): readonly {
  method: string;
  path: string;
  operationId: string;
}[] {
  return rows.map((row) => ({ method: row.method, path: row.path, operationId: row.operationId }));
}
