/** The 48 OpenAPI operations of the Training API v3.2, as one compact table. */

import type { EndpointSpec } from "./transport";

/**
 * Compact route table: one `"METHOD /path OperationId"` row per OpenAPI
 * operation. `SDK_ENDPOINTS`, the MCP catalogue and every SDK method are
 * derived from this single table.
 */
export const ROWS: readonly string[] = [
  "GET /domains GetDomains",
  "GET /domains/{domainId} GetDomain",
  "GET /projects GetProjects",
  "POST /projects CreateProject",
  "POST /projects/import ImportProject",
  "DELETE /projects/{projectId} DeleteProject",
  "GET /projects/{projectId} GetProject",
  "PATCH /projects/{projectId} UpdateProject",
  "GET /projects/{projectId}/export ExportProject",
  "DELETE /projects/{projectId}/images DeleteImages",
  "POST /projects/{projectId}/images CreateImagesFromData",
  "POST /projects/{projectId}/images/files CreateImagesFromFiles",
  "GET /projects/{projectId}/images/id GetImagesByIds",
  "POST /projects/{projectId}/images/predictions CreateImagesFromPredictions",
  "DELETE /projects/{projectId}/images/regions DeleteImageRegions",
  "POST /projects/{projectId}/images/regions CreateImageRegions",
  "POST /projects/{projectId}/images/suggested QuerySuggestedImages",
  "POST /projects/{projectId}/images/suggested/count QuerySuggestedImageCount",
  "GET /projects/{projectId}/images/tagged GetTaggedImages",
  "GET /projects/{projectId}/images/tagged/count GetTaggedImageCount",
  "DELETE /projects/{projectId}/images/tags DeleteImageTags",
  "POST /projects/{projectId}/images/tags CreateImageTags",
  "GET /projects/{projectId}/images/untagged GetUntaggedImages",
  "GET /projects/{projectId}/images/untagged/count GetUntaggedImageCount",
  "POST /projects/{projectId}/images/urls CreateImagesFromUrls",
  "POST /projects/{projectId}/images/{imageId}/regionproposals GetImageRegionProposals",
  "GET /projects/{projectId}/iterations GetIterations",
  "DELETE /projects/{projectId}/iterations/{iterationId} DeleteIteration",
  "GET /projects/{projectId}/iterations/{iterationId} GetIteration",
  "PATCH /projects/{projectId}/iterations/{iterationId} UpdateIteration",
  "GET /projects/{projectId}/iterations/{iterationId}/export GetExports",
  "POST /projects/{projectId}/iterations/{iterationId}/export ExportIteration",
  "GET /projects/{projectId}/iterations/{iterationId}/performance GetIterationPerformance",
  "GET /projects/{projectId}/iterations/{iterationId}/performance/images GetImagePerformances",
  "GET /projects/{projectId}/iterations/{iterationId}/performance/images/count GetImagePerformanceCount",
  "DELETE /projects/{projectId}/iterations/{iterationId}/publish UnpublishIteration",
  "POST /projects/{projectId}/iterations/{iterationId}/publish PublishIteration",
  "DELETE /projects/{projectId}/predictions DeletePrediction",
  "POST /projects/{projectId}/predictions/query QueryPredictions",
  "POST /projects/{projectId}/quicktest/image QuickTestImage",
  "POST /projects/{projectId}/quicktest/url QuickTestImageUrl",
  "GET /projects/{projectId}/tags GetTags",
  "POST /projects/{projectId}/tags CreateTag",
  "DELETE /projects/{projectId}/tags/{tagId} DeleteTag",
  "GET /projects/{projectId}/tags/{tagId} GetTag",
  "PATCH /projects/{projectId}/tags/{tagId} UpdateTag",
  "POST /projects/{projectId}/tagsandregions/suggestions SuggestTagsAndRegions",
  "POST /projects/{projectId}/train TrainProject",
];

/** One parsed row of {@link ROWS}. */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Parses one `"METHOD /path OperationId"` row. */
export function parseRow(row: string): Route {
  const [method = "", path = "", operationId = ""] = row.split(" ");
  return { method, path, operationId };
}

/** Parsed rows, indexed like {@link ROWS}. */
export const ROUTES: readonly Route[] = ROWS.map(parseRow);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => ({
  method: route.method,
  path: route.path,
  operationId: route.operationId,
}));

/** `{placeholder}` names of a path template, in declaration order. */
export function templateParams(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    if (match[1] !== undefined) {
      names.push(match[1]);
    }
  }
  return names;
}

/** `GetDomains` becomes `get_domains`, the MCP tool naming convention. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** `GetDomains` becomes `Get domains`, used in tool descriptions. */
export function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** POST rows whose input travels as query parameters instead of a JSON body. */
const QUERY_POST: ReadonlySet<number> = new Set([3, 4, 31, 36, 42, 46, 47]);

/** Rows that mix a JSON body with query parameters. */
const MIXED: Readonly<Record<number, readonly string[]>> = {
  10: ["tagIds"],
  16: ["iterationId"],
  17: ["iterationId"],
  39: ["iterationId", "store"],
  40: ["iterationId", "store"],
};

/** Multipart form fields; every other input field of those rows routes normally. */
const FORM: Readonly<Record<number, readonly string[]>> = { 10: ["imageData"], 39: ["imageData"] };

/** Field names whose value *is* the JSON body, rather than a key of it. */
const WRAPPERS: ReadonlySet<string> = new Set([
  "batch",
  "filter",
  "iteration",
  "project",
  "tag",
  "token",
  "trainingParameters",
]);

/** How one row splits a flat input object into query, form and body parts. */
export interface RowRouting {
  readonly query: readonly string[];
  readonly form: readonly string[];
  readonly body: readonly string[];
}

/** Route one flat input object's keys according to the row's OpenAPI shape. */
export function routing(row: number, keys: readonly string[]): RowRouting {
  const method = ROUTES[row]?.method ?? "GET";
  const form = FORM[row] ?? [];
  const rest = keys.filter((key) => !form.includes(key));
  if (QUERY_POST.has(row) || method === "GET" || method === "DELETE") {
    const body = row === 47 ? rest.filter((key) => WRAPPERS.has(key)) : [];
    return { query: rest.filter((key) => !body.includes(key)), form, body };
  }
  const mixed = MIXED[row] ?? [];
  return { query: rest.filter((key) => mixed.includes(key)), form, body: rest.filter((key) => !mixed.includes(key)) };
}

/** Builds the JSON body of one row from its routed fields and the input object. */
export function buildBody(
  fields: readonly string[],
  input: Readonly<Record<string, unknown>>
): unknown {
  if (fields.length === 0) {
    return undefined;
  }
  if (fields.length === 1 && WRAPPERS.has(fields[0] ?? "")) {
    return input[fields[0] ?? ""];
  }
  return Object.fromEntries(fields.map((field) => [field, input[field]]));
}
