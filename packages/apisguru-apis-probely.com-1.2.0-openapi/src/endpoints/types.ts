export type EndpointRow = readonly [method: string, path: string, operationId: string];

export type QueryKind = "string" | "int" | "array";

export interface QueryParam {
  name: string;
  kind: QueryKind;
}

export const QUERY_PARAMS: Record<string, QueryParam> = {
  page: { name: "page", kind: "int" },
  length: { name: "length", kind: "int" },
  ordering: { name: "ordering", kind: "string" },
  search: { name: "search", kind: "string" },
  started: { name: "started", kind: "array" },
  status: { name: "status", kind: "string" },
  scan: { name: "scan", kind: "array" },
  severity: { name: "severity", kind: "string" },
  state: { name: "state", kind: "string" },
  assignee: { name: "assignee", kind: "array" },
  label: { name: "label", kind: "array" },
  token: { name: "token", kind: "string" },
  date: { name: "date", kind: "string" },
};

const LIST_TOKENS = ["page", "length", "ordering", "search"];

export const ENDPOINT_QUERY: Record<string, string[]> = {
  "GET /events/": LIST_TOKENS,
  "GET /frameworks/": LIST_TOKENS,
  "GET /keys/": LIST_TOKENS,
  "GET /labels/": LIST_TOKENS,
  "GET /profile/": LIST_TOKENS,
  "GET /targets/": LIST_TOKENS,
  "GET /targets/all/scans/": [...LIST_TOKENS, "started", "status"],
  "GET /targets/all/scheduledscans/expanded/": ["length"],
  "GET /targets/{target_id}/assets/": LIST_TOKENS,
  "GET /targets/{target_id}/findings/": [
    ...LIST_TOKENS,
    "scan",
    "severity",
    "state",
    "assignee",
    "label",
  ],
  "GET /targets/{target_id}/findings/report/": ["token"],
  "GET /targets/{target_id}/keys/": LIST_TOKENS,
  "GET /targets/{target_id}/scans/": [...LIST_TOKENS, "started", "status"],
  "GET /targets/{target_id}/scans/retrieve_page/": ["length", "date"],
  "GET /targets/{target_id}/scheduledscans/": LIST_TOKENS,
  "GET /targets/{target_id}/scheduledscans/expanded/": ["length"],
  "GET /users/": LIST_TOKENS,
  "GET /vulnerability_definitions/": LIST_TOKENS,
};

export function pathParamsOf(path: string): string[] {
  const names: string[] = [];
  const pattern = /\{([^}]+)\}/g;
  let match = pattern.exec(path);
  while (match) {
    const name = match[1];
    if (name) names.push(name);
    match = pattern.exec(path);
  }
  return names;
}

export function queryParamsOf(method: string, path: string): QueryParam[] {
  const tokens = ENDPOINT_QUERY[`${method} ${path}`];
  if (!tokens) return [];
  const params: QueryParam[] = [];
  for (const token of tokens) {
    const param = QUERY_PARAMS[token];
    if (param) params.push(param);
  }
  return params;
}
