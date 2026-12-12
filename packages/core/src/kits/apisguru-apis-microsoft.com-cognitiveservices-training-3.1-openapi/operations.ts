/**
 * Runtime implementation of every operation method of the Training SDK.
 *
 * One row per endpoint records the method name, the HTTP verb, the path
 * template and the positional argument order, so the 46 operations share one
 * dispatcher instead of 46 hand-written bodies.
 *
 * Argument tokens: `p` path parameter, `q` query bag, `b` JSON body,
 * `f` multipart body, `s` scalar query value named by `qnames`, `o` options.
 */
import type { TrainingClientOperations } from "./operation-types";
import type { QueryBag, RequestOptions } from "./types";

/** Minimal client surface the dispatcher needs. */
interface Invoker {
  invoke<T>(
    method: string,
    path: string,
    pathParams?: Record<string, string>,
    query?: QueryBag,
    body?: unknown,
    options?: RequestOptions
  ): Promise<T>;
}

/** One operation of the table. */
interface OperationRow {
  readonly name: keyof TrainingClientOperations;
  readonly method: string;
  readonly path: string;
  /** Positional argument order of the method. */
  readonly order: string;
  /** Query parameter names consumed by `s` tokens, in order. */
  readonly qnames?: readonly string[];
}

/** Path parameter names of a template, in template order. */
export function pathNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    if (match[1] !== undefined) {
      names.push(match[1]);
    }
  }
  return names;
}

const OPERATION_ROWS: readonly OperationRow[] = [
  { name: "getDomains", method: "GET", path: "/domains", order: "o" },
  { name: "getDomain", method: "GET", path: "/domains/{domainId}", order: "po" },
  { name: "getProjects", method: "GET", path: "/projects", order: "o" },
  { name: "createProject", method: "POST", path: "/projects", order: "qo" },
  { name: "deleteProject", method: "DELETE", path: "/projects/{projectId}", order: "po" },
  { name: "getProject", method: "GET", path: "/projects/{projectId}", order: "po" },
  { name: "updateProject", method: "PATCH", path: "/projects/{projectId}", order: "pbo" },
  { name: "deleteImages", method: "DELETE", path: "/projects/{projectId}/images", order: "pqo" },
  { name: "createImagesFromData", method: "POST", path: "/projects/{projectId}/images", order: "pfqo" },
  { name: "createImagesFromFiles", method: "POST", path: "/projects/{projectId}/images/files", order: "pbo" },
  { name: "getImagesByIds", method: "GET", path: "/projects/{projectId}/images/id", order: "pqo" },
  {
    name: "createImagesFromPredictions",
    method: "POST",
    path: "/projects/{projectId}/images/predictions",
    order: "pbo",
  },
  {
    name: "deleteImageRegions",
    method: "DELETE",
    path: "/projects/{projectId}/images/regions",
    order: "pso",
    qnames: ["regionIds"],
  },
  { name: "createImageRegions", method: "POST", path: "/projects/{projectId}/images/regions", order: "pbo" },
  {
    name: "querySuggestedImages",
    method: "POST",
    path: "/projects/{projectId}/images/suggested",
    order: "psbo",
    qnames: ["iterationId"],
  },
  {
    name: "querySuggestedImageCount",
    method: "POST",
    path: "/projects/{projectId}/images/suggested/count",
    order: "psbo",
    qnames: ["iterationId"],
  },
  { name: "getTaggedImages", method: "GET", path: "/projects/{projectId}/images/tagged", order: "pqo" },
  { name: "getTaggedImageCount", method: "GET", path: "/projects/{projectId}/images/tagged/count", order: "pqo" },
  {
    name: "deleteImageTags",
    method: "DELETE",
    path: "/projects/{projectId}/images/tags",
    order: "psso",
    qnames: ["imageIds", "tagIds"],
  },
  { name: "createImageTags", method: "POST", path: "/projects/{projectId}/images/tags", order: "pbo" },
  { name: "getUntaggedImages", method: "GET", path: "/projects/{projectId}/images/untagged", order: "pqo" },
  {
    name: "getUntaggedImageCount",
    method: "GET",
    path: "/projects/{projectId}/images/untagged/count",
    order: "pqo",
  },
  { name: "createImagesFromUrls", method: "POST", path: "/projects/{projectId}/images/urls", order: "pbo" },
  {
    name: "getImageRegionProposals",
    method: "POST",
    path: "/projects/{projectId}/images/{imageId}/regionproposals",
    order: "ppo",
  },
  { name: "getIterations", method: "GET", path: "/projects/{projectId}/iterations", order: "po" },
  {
    name: "deleteIteration",
    method: "DELETE",
    path: "/projects/{projectId}/iterations/{iterationId}",
    order: "ppo",
  },
  { name: "getIteration", method: "GET", path: "/projects/{projectId}/iterations/{iterationId}", order: "ppo" },
  {
    name: "updateIteration",
    method: "PATCH",
    path: "/projects/{projectId}/iterations/{iterationId}",
    order: "ppbo",
  },
  {
    name: "getExports",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    order: "ppo",
  },
  {
    name: "exportIteration",
    method: "POST",
    path: "/projects/{projectId}/iterations/{iterationId}/export",
    order: "ppqo",
  },
  {
    name: "getIterationPerformance",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance",
    order: "ppqo",
  },
  {
    name: "getImagePerformances",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images",
    order: "ppqo",
  },
  {
    name: "getImagePerformanceCount",
    method: "GET",
    path: "/projects/{projectId}/iterations/{iterationId}/performance/images/count",
    order: "ppqo",
  },
  {
    name: "unpublishIteration",
    method: "DELETE",
    path: "/projects/{projectId}/iterations/{iterationId}/publish",
    order: "ppo",
  },
  {
    name: "publishIteration",
    method: "POST",
    path: "/projects/{projectId}/iterations/{iterationId}/publish",
    order: "ppqo",
  },
  {
    name: "deletePrediction",
    method: "DELETE",
    path: "/projects/{projectId}/predictions",
    order: "pso",
    qnames: ["ids"],
  },
  { name: "queryPredictions", method: "POST", path: "/projects/{projectId}/predictions/query", order: "pbo" },
  { name: "quickTestImage", method: "POST", path: "/projects/{projectId}/quicktest/image", order: "pfqo" },
  { name: "quickTestImageUrl", method: "POST", path: "/projects/{projectId}/quicktest/url", order: "pbqo" },
  { name: "getTags", method: "GET", path: "/projects/{projectId}/tags", order: "pqo" },
  { name: "createTag", method: "POST", path: "/projects/{projectId}/tags", order: "pqo" },
  { name: "deleteTag", method: "DELETE", path: "/projects/{projectId}/tags/{tagId}", order: "ppo" },
  { name: "getTag", method: "GET", path: "/projects/{projectId}/tags/{tagId}", order: "ppqo" },
  { name: "updateTag", method: "PATCH", path: "/projects/{projectId}/tags/{tagId}", order: "ppbo" },
  {
    name: "suggestTagsAndRegions",
    method: "POST",
    path: "/projects/{projectId}/tagsandregions/suggestions",
    order: "psso",
    qnames: ["iterationId", "imageIds"],
  },
  { name: "trainProject", method: "POST", path: "/projects/{projectId}/train", order: "pqo" },
];

/** Wraps binary image data in multipart form data unless it already is. */
export function toFormData(value: unknown): FormData {
  if (value instanceof FormData) {
    return value;
  }
  const form = new FormData();
  if (value instanceof Blob) {
    form.append("imageData", value, "image");
  } else {
    form.append("imageData", String(value ?? ""));
  }
  return form;
}

/** Turns one row plus its positional arguments into one `invoke` call. */
function dispatch(target: Invoker, row: OperationRow, args: readonly unknown[]): Promise<unknown> {
  const names = pathNames(row.path);
  const pathParams: Record<string, string> = {};
  const query: QueryBag = {};
  const qnames = row.qnames ?? [];
  let pathIndex = 0;
  let queryIndex = 0;
  let position = 0;
  let body: unknown;
  let options: RequestOptions | undefined;
  for (const token of row.order) {
    const arg = args[position];
    position += 1;
    if (token === "p") {
      pathParams[names[pathIndex] as string] = String(arg);
      pathIndex += 1;
    } else if (token === "q") {
      Object.assign(query, (arg ?? {}) as QueryBag);
    } else if (token === "s") {
      query[qnames[queryIndex] as string] = arg as QueryBag[string];
      queryIndex += 1;
    } else if (token === "b") {
      body = arg;
    } else if (token === "f") {
      body = toFormData(arg);
    } else {
      options = arg as RequestOptions | undefined;
    }
  }
  const hasQuery = Object.keys(query).length > 0;
  return target.invoke(row.method, row.path, pathParams, hasQuery ? query : undefined, body, options);
}

/** Installs every operation method on the prototype of the client class. */
export function installOperations(proto: object): void {
  const target = proto as Record<string, unknown>;
  for (const row of OPERATION_ROWS) {
    target[row.name] = function (this: Invoker, ...args: unknown[]): Promise<unknown> {
      return dispatch(this, row, args);
    };
  }
}
