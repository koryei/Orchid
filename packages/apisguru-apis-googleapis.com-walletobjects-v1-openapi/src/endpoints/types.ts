export type ParamKind = "p" | "q";

export interface EndpointParam {
  name: string;
  kind: ParamKind;
}

export type EndpointRow = readonly [
  method: string,
  path: string,
  operationId: string,
  params?: string,
];

const PATH_TOKEN = /\{([^}]+)\}/g;

export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_TOKEN)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

export function parseParams(params: string | undefined): EndpointParam[] {
  if (!params) return [];
  const out: EndpointParam[] = [];
  for (const entry of params.split(",")) {
    const [name, kind] = entry.split(":");
    if (!name) continue;
    out.push({ name, kind: kind === "p" ? "p" : "q" });
  }
  return out;
}

export function rowKey(row: EndpointRow): string {
  return `${row[0]} ${row[1]}`;
}
