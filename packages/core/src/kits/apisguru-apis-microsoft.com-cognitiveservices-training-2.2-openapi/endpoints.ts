/**
 * Endpoint table of the Custom Vision Training v2.2 surface.
 *
 * One row string is one OpenAPI operation:
 * `"<METHOD> <path template> <operationId>"` optionally followed by a comma
 * separated list of query parameter names. Path parameters are the
 * `{placeholders}` of the template, so no row repeats information the template
 * already holds. The table is the single source of truth for both
 * `SDK_ENDPOINTS` and the MCP tool catalogue.
 */
import { parseRows, pathNames as templateNames, queryNames as rowQueryNames, type Row } from "../../sdk-table";
import type { EndpointSpec, PathValue, QueryValue } from "./types";

export type { Row } from "../../sdk-table";

/** Every operation of the API, one row per operation. */
export const ROW_TABLE: readonly string[] = [
  "GET /domains GetDomains",
  "GET /domains/{domainId} GetDomain",
  "GET /projects GetProjects",
  "POST /projects CreateProject name,description,domainId,classificationType",
  "DELETE /projects/{projectId} DeleteProject",
  "GET /projects/{projectId} GetProject",
  "PATCH /projects/{projectId} UpdateProject",
  "DELETE /projects/{projectId}/images DeleteImages imageIds",
  "POST /projects/{projectId}/images CreateImagesFromData tagIds",
  "POST /projects/{projectId}/images/files CreateImagesFromFiles",
  "GET /projects/{projectId}/images/id GetImagesByIds imageIds,iterationId",
  "POST /projects/{projectId}/images/predictions CreateImagesFromPredictions",
  "DELETE /projects/{projectId}/images/regions DeleteImageRegions regionIds",
  "POST /projects/{projectId}/images/regions CreateImageRegions",
  "GET /projects/{projectId}/images/tagged GetTaggedImages iterationId,tagIds,orderBy,take,skip",
  "GET /projects/{projectId}/images/tagged/count GetTaggedImageCount iterationId,tagIds",
  "DELETE /projects/{projectId}/images/tags DeleteImageTags imageIds,tagIds",
  "POST /projects/{projectId}/images/tags CreateImageTags",
  "GET /projects/{projectId}/images/untagged GetUntaggedImages iterationId,orderBy,take,skip",
  "GET /projects/{projectId}/images/untagged/count GetUntaggedImageCount iterationId",
  "POST /projects/{projectId}/images/urls CreateImagesFromUrls",
  "GET /projects/{projectId}/iterations GetIterations",
  "DELETE /projects/{projectId}/iterations/{iterationId} DeleteIteration",
  "GET /projects/{projectId}/iterations/{iterationId} GetIteration",
  "PATCH /projects/{projectId}/iterations/{iterationId} UpdateIteration",
  "GET /projects/{projectId}/iterations/{iterationId}/export GetExports",
  "POST /projects/{projectId}/iterations/{iterationId}/export ExportIteration platform,flavor",
  "GET /projects/{projectId}/iterations/{iterationId}/performance GetIterationPerformance threshold,overlapThreshold",
  "GET /projects/{projectId}/iterations/{iterationId}/performance/images GetImagePerformances tagIds,orderBy,take,skip",
  "GET /projects/{projectId}/iterations/{iterationId}/performance/images/count GetImagePerformanceCount tagIds",
  "DELETE /projects/{projectId}/predictions DeletePrediction ids",
  "POST /projects/{projectId}/predictions/query QueryPredictions",
  "POST /projects/{projectId}/quicktest/image QuickTestImage iterationId",
  "POST /projects/{projectId}/quicktest/url QuickTestImageUrl iterationId",
  "GET /projects/{projectId}/tags GetTags iterationId",
  "POST /projects/{projectId}/tags CreateTag name,description,type",
  "DELETE /projects/{projectId}/tags/{tagId} DeleteTag",
  "GET /projects/{projectId}/tags/{tagId} GetTag iterationId",
  "PATCH /projects/{projectId}/tags/{tagId} UpdateTag",
  "POST /projects/{projectId}/train TrainProject",
  "POST /{projectId}/images/{imageId}/regionproposals GetImageRegionProposals",
];

/** Parsed rows of {@link ROW_TABLE}, in declaration order. */
export const ROWS: readonly Row[] = parseRows(ROW_TABLE);

/** The endpoint manifest of this API (100% of the OpenAPI operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => ({
  method: row.m,
  path: row.p,
  operationId: row.n,
}));

/** Path parameter names of a template, in declaration order. */
export function pathNames(template: string): string[] {
  return templateNames(template);
}

/** Query parameter names of a row: its own list plus the fragment keys. */
export function queryNames(row: Row): string[] {
  return rowQueryNames(row);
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

/** Looks an operation up by its operation id. */
export function findRow(operationId: string): Row {
  const found = ROWS.find((row) => row.n === operationId);
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/** Path template of a row without its query fragment. */
export function template(row: Row): string {
  const hashAt = row.p.indexOf("#");
  return hashAt < 0 ? row.p : row.p.slice(0, hashAt);
}

/** One flat input object split into the three request parts. */
export interface RouteParts {
  readonly pathParams: Record<string, PathValue>;
  readonly query: Record<string, QueryValue>;
  readonly body: Record<string, unknown> | undefined;
}

/** Splits a flat input object into path parameters, query parameters and body. */
export function splitInput(row: Row, input: Record<string, unknown>): RouteParts {
  const pathParams: Record<string, PathValue> = {};
  const query: Record<string, QueryValue> = {};
  const body: Record<string, unknown> = {};
  const paths = pathNames(template(row));
  const queries = queryNames(row);
  for (const [key, value] of Object.entries(input)) {
    if (paths.includes(key)) {
      pathParams[key] = value as PathValue;
    } else if (queries.includes(key)) {
      query[key] = value as QueryValue;
    } else {
      body[key] = value;
    }
  }
  return { pathParams, query, body: Object.keys(body).length === 0 ? undefined : body };
}
