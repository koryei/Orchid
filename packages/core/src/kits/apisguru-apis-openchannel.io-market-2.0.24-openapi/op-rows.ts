/**
 * Compact parameter rows describing one OpenAPI operation: the shared
 * vocabulary between the operation table and the MCP schema builder.
 */

/** One declared parameter: `[scope:name, kind, description, ...enum values]`. */
export type ParamRow = readonly [string, string, string, ...string[]];

/** One OpenAPI operation: name, description and its compact parameter spec. */
export interface OpRow {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  /** `scope:name,kind,description` entries separated by `|` (`p:` path, `q:` query). */
  readonly spec?: string;
}

/** Parse one `scope:name,kind,description[,value...]` entry into a parameter row. */
function parseEntry(entry: string): ParamRow {
  const first = entry.indexOf(",");
  const second = entry.indexOf(",", first + 1);
  const third = entry.indexOf(",", second + 1);
  const [scope = "q", name = ""] = entry.slice(0, first).split(":");
  const kind = entry.slice(first + 1, second);
  const description = entry.slice(second + 1, third < 0 ? entry.length : third);
  const values = third < 0 ? [] : entry.slice(third + 1).split(",");
  return [`${scope}:${name}`, kind, description, ...values] as const;
}

/** Parse a compact parameter string into parameter rows. */
export function parseParams(spec: string): readonly ParamRow[] {
  return spec
    .split("|")
    .filter((entry) => entry.length > 0)
    .map(parseEntry);
}
