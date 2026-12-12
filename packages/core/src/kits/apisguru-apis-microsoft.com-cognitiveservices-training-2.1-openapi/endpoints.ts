/**
 * Table-driven description of the Azure Custom Vision Training v2.1 surface.
 *
 * One row is one OpenAPI operation: method, path template, operation id, the
 * query parameter names it accepts (and which of them are required), the input
 * key that travels as its JSON body and the input key sent as multipart data.
 * Path parameters are the `{placeholders}` of the template, so no row repeats
 * information the template already holds.
 */

/** One operation of the training API. */
export interface TrainingRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly query?: readonly string[];
  readonly required?: readonly string[];
  readonly bodyKey?: string;
  readonly formKey?: string;
}

/** Every operation exposed by the SDK and the MCP server. */
export const TRAINING_ROWS: readonly TrainingRow[] = [
  { method: "GET", path: "/domains", operationId: "GetDomains" },
  { method: "GET", path: "/domains/{domainId}", operationId: "GetDomain" },
  { method: "GET", path: "/projects", operationId: "GetProjects" },
  {
    method: "POST",
    path: "/projects",
    operationId: "CreateProject",
    query: ["name", "description", "domainId", "classificationType"],
    required: ["name"],
  },
  { method: "DELETE", path: "/projects/{projectId}", operationId: "DeleteProject" },
  { method: "GET", path: "/projects/{projectId}", operationId: "GetProject" },
  { method: "PATCH", path: "/projects/{projectId}", operationId: "UpdateProject", bodyKey: "project" },
  {
    method: "DELETE",
    path: "/projects/{projectId}/images",
    operationId: "DeleteImages",
    query: ["imageIds"],
    required: ["imageIds"],
  },
  {
    method: "POST",
    path: "/projects/{projectId}/images",
    operationId: "CreateImagesFromData",
    query: ["tagIds"],
    formKey: "imageData",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/images/files",
    operationId: "CreateImagesFromFiles",
    bodyKey: "batch",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/images/id",
    operationId: "GetImagesByIds",
    query: ["imageIds", "iterationId"],
  },
  {
    method: "POST",
    path: "/projects/{projectId}/images/predictions",
    operationId: "CreateImagesFromPredictions",
    bodyKey: "batch",
  },
  {
    method: "DELETE",
    path: "/projects/{projectId}/images/regions",
    operationId: "DeleteImageRegions",
    query: ["regionIds"],
    required: ["regionIds"],
  },
  {
    method: "POST",
    path: "/projects/{projectId}/images/regions",
    operationId: "CreateImageRegions",
    bodyKey: "batch",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/images/tagged",
    operationId: "GetTaggedImages",
    query: ["iterationId", "tagIds", "orderBy", "take", "skip"],
  },
  {
    method: "GET",
    path: "/projects/{projectId}/images/tagged/count",
    operationId: "GetTaggedImageCount",
    query: ["iterationId", "tagIds"],
  },
  {
    method: "DELETE",
    path: "/projects/{projectId}/images/tags",
    operationId: "DeleteImageTags",
    query: ["imageIds", "tagIds"],
    required: ["imageIds", "tagIds"],
  },
  {
    method: "POST",
    path: "/projects/{projectId}/images/tags",
    operationId: "CreateImageTags",
    bodyKey: "batch",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/images/untagged",
    operationId: "GetUntaggedImages",
    query: ["iterationId", "orderBy", "take", "skip"],
  },
  {
    method: "GET",
    path: "/projects/{projectId}/images/untagged/count",
    operationId: "GetUntaggedImageCount",
    query: ["iterationId"],
  },
  {
    method: "POST",
    path: "/projects/{projectId}/images/urls",
    operationId: "CreateImagesFromUrls",
    bodyKey: "batch",
  },
  { method: "GET", path: "/projects/{projectId}/iterations", operationId: "GetIterations" },
  {
    method: "DELETE",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "DeleteIteration",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "GetIteration",
  },
  {
    method: "PATCH",
    path: "/projects/{projectId}/iterations/{iterationId}",
    operationId: "UpdateIteration",
    bodyKey: "iteration",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    operationId: "GetExports",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    operationId: "ExportIteration",
    query: ["platform", "flavor"],
    required: ["platform"],
  },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance",
    operationId: "GetIterationPerformance",
    query: ["threshold", "overlapThreshold"],
  },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
    operationId: "GetImagePerformances",
    query: ["tagIds", "orderBy", "take", "skip"],
  },
  {
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
    operationId: "GetImagePerformanceCount",
    query: ["tagIds"],
  },
  {
    method: "DELETE",
    path: "/projects/{projectId}/predictions",
    operationId: "DeletePrediction",
    query: ["ids"],
    required: ["ids"],
  },
  {
    method: "POST",
    path: "/projects/{projectId}/predictions/query",
    operationId: "QueryPredictions",
    bodyKey: "token",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/quicktest/image",
    operationId: "QuickTestImage",
    query: ["iterationId"],
    formKey: "imageData",
  },
  {
    method: "POST",
    path: "/projects/{projectId}/quicktest/url",
    operationId: "QuickTestImageUrl",
    query: ["iterationId"],
    bodyKey: "imageUrl",
  },
  {
    method: "GET",
    path: "/projects/{projectId}/tags",
    operationId: "GetTags",
    query: ["iterationId"],
  },
  {
    method: "POST",
    path: "/projects/{projectId}/tags",
    operationId: "CreateTag",
    query: ["name", "description"],
    required: ["name"],
  },
  { method: "DELETE", path: "/projects/{projectId}/tags/{tagId}", operationId: "DeleteTag" },
  {
    method: "GET",
    path: "/projects/{projectId}/tags/{tagId}",
    operationId: "GetTag",
    query: ["iterationId"],
  },
  {
    method: "PATCH",
    path: "/projects/{projectId}/tags/{tagId}",
    operationId: "UpdateTag",
    bodyKey: "tag",
  },
  { method: "POST", path: "/projects/{projectId}/train", operationId: "TrainProject" },
  {
    method: "POST",
    path: "/{projectId}/images/{imageId}/regionproposals",
    operationId: "GetImageRegionProposals",
  },
];

/** Path parameter names of a template, in declaration order. */
export function pathParams(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `GetDomains` becomes `getDomains`, the SDK method and MCP tool name. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Looks an operation up by its operation id. */
export function findRow(operationId: string): TrainingRow | undefined {
  return TRAINING_ROWS.find((row) => row.operationId === operationId);
}

/** Looks an operation up by id, failing loudly for an unknown one. */
export function mustRow(operationId: string): TrainingRow {
  const found = findRow(operationId);
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}
