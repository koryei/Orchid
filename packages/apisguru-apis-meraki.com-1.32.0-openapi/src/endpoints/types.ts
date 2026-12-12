/**
 * Shared row primitives for the table-driven Meraki SDK.
 *
 * Every OpenAPI operation is stored as one compact tuple so the whole
 * endpoint table stays small enough to ship inside a < 15 KB gzipped SDK.
 */

export type EndpointRow = [method: string, path: string, operationId: string];

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

export function toEndpoint(row: EndpointRow): Endpoint {
  return { method: row[0], path: row[1], operationId: row[2] };
}

/** Extract the ordered, de-duplicated `{name}` placeholders of a path template. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  const pattern = /\{([^{}]+)\}/g;
  let match = pattern.exec(path);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
    match = pattern.exec(path);
  }
  return names;
}
