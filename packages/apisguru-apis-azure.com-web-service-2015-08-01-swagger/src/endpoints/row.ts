/** One OpenAPI operation: `[METHOD, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Path template parameters, e.g. `/a/{id}/b` -> `["id"]`. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

/** Replace `{name}` placeholders with encoded parameter values. */
export function fillPath(path: string, params: Readonly<Record<string, string>>): string {
  return path.replace(/\{([^}]+)\}/g, (_all, name: string) => {
    const value = params[name];
    return encodeURIComponent(value === undefined ? "" : value);
  });
}

/** Lower-case method + camel-cased operation id, e.g. `providerGetPublishingUser`. */
export function toolName(row: EndpointRow): string {
  const id = row[2].replace(/[^A-Za-z0-9]+/g, " ").trim();
  const words = id.split(/\s+/);
  if (words.length === 0 || id.length === 0) return `${row[0].toLowerCase()}_${row[1]}`;
  const camel = words
    .map((w, i) => (i === 0 ? w.charAt(0).toLowerCase() + w.slice(1) : w.charAt(0).toUpperCase() + w.slice(1)))
    .join("");
  return camel;
}
