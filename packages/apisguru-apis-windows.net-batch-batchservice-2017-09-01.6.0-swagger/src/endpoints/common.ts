/** One OpenAPI operation as a compact table row: method, path template, operation id. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Every `{name}` placeholder inside a path template. */
export function pathParams(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
