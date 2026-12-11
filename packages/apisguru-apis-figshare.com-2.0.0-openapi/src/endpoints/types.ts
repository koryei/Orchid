export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type EndpointRow = readonly [HttpMethod, string, string];

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export function toEndpoints(rows: readonly EndpointRow[]): SDKEndpoint[] {
  return rows.map((row) => ({ method: row[0], path: row[1], operationId: row[2] }));
}

export function pathParams(path: string): string[] {
  const out: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}")) out.push(segment.slice(1, -1));
  }
  return out;
}
