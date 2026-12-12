/**
 * Operation table of the Azure API Management Products API.
 *
 * One row is `[method, path, operationId, requiresIfMatch?]`, so every
 * operation costs a single short line and the SDK, the MCP catalogue and the
 * path templates are all derived from the same source of truth.
 */
import type { EndpointSpec } from "./types";

const P =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products";
const PRODUCT = P + "/{productId}";
const APIS = PRODUCT + "/apis";
const API = APIS + "/{apiId}";
const GROUPS = PRODUCT + "/groups";
const GROUP = GROUPS + "/{groupId}";
const POLICIES = PRODUCT + "/policies";
const POLICY = POLICIES + "/{policyId}";
const SUBSCRIPTIONS = PRODUCT + "/subscriptions";
const TAGS = PRODUCT + "/tags";
const TAG = TAGS + "/{tagId}";

/** `[method, path, operationId, requiresIfMatch?]`. */
export type Row = readonly [string, string, string, 1?];

/** Operation table shared by the SDK client and the MCP server. */
export const OPERATIONS: readonly Row[] = [
  ["GET", P, "Product_ListByService"],
  ["DELETE", PRODUCT, "Product_Delete", 1],
  ["GET", PRODUCT, "Product_Get"],
  ["HEAD", PRODUCT, "Product_GetEntityTag"],
  ["PATCH", PRODUCT, "Product_Update"],
  ["PUT", PRODUCT, "Product_CreateOrUpdate"],
  ["GET", APIS, "ProductApi_ListByProduct"],
  ["DELETE", API, "ProductApi_Delete"],
  ["HEAD", API, "ProductApi_CheckEntityExists"],
  ["PUT", API, "ProductApi_CreateOrUpdate"],
  ["GET", GROUPS, "ProductGroup_ListByProduct"],
  ["DELETE", GROUP, "ProductGroup_Delete"],
  ["HEAD", GROUP, "ProductGroup_CheckEntityExists"],
  ["PUT", GROUP, "ProductGroup_CreateOrUpdate"],
  ["GET", POLICIES, "ProductPolicy_ListByProduct"],
  ["DELETE", POLICY, "ProductPolicy_Delete"],
  ["GET", POLICY, "ProductPolicy_Get"],
  ["HEAD", POLICY, "ProductPolicy_GetEntityTag"],
  ["PUT", POLICY, "ProductPolicy_CreateOrUpdate"],
  ["GET", SUBSCRIPTIONS, "ProductSubscriptions_List"],
  ["GET", TAGS, "Tag_ListByProduct"],
  ["DELETE", TAG, "Tag_DetachFromProduct"],
  ["GET", TAG, "Tag_GetByProduct"],
  ["HEAD", TAG, "Tag_GetEntityStateByProduct"],
  ["PUT", TAG, "Tag_AssignToProduct"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** Query aliases required by the OData style of this API. */
export const QUERY_ALIAS: Readonly<Record<string, string>> = {
  filter: "$filter",
  top: "$top",
  skip: "$skip",
};

const PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;

/** Precompiled OpenAPI path template: literals interleaved with parameter names. */
export interface Template {
  readonly segments: readonly string[];
  readonly names: readonly string[];
}

/** Split a path template into literal segments and `{placeholder}` names. */
export function compileTemplate(template: string): Template {
  const segments: string[] = [];
  const names: string[] = [];
  PLACEHOLDER.lastIndex = 0;
  let last = 0;
  let match = PLACEHOLDER.exec(template);
  while (match !== null) {
    segments.push(template.slice(last, match.index));
    names.push(match[1] === undefined ? "" : match[1]);
    last = match.index + match[0].length;
    match = PLACEHOLDER.exec(template);
  }
  segments.push(template.slice(last));
  return { segments, names };
}

const TEMPLATE_CACHE = new Map<string, Template>();

/** Compiled template, memoised per path string. */
export function templateFor(template: string): Template {
  const cached = TEMPLATE_CACHE.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const compiled = compileTemplate(template);
  TEMPLATE_CACHE.set(template, compiled);
  return compiled;
}

/** `Product_ListByService` -> `productListByService`. */
export function methodName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + rest.join("");
}

/** One operation, precompiled once for allocation-light dispatch. */
export interface Operation {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly methodKey: string;
  readonly ifMatchRequired: boolean;
  readonly segments: readonly string[];
  readonly names: readonly string[];
  readonly paramNames: ReadonlySet<string>;
}

/** Compile one table row into a dispatchable operation. */
export function compileOperation(
  method: string,
  path: string,
  operationId: string,
  ifMatch: 1 | undefined
): Operation {
  const template = templateFor(path);
  return {
    method,
    path,
    operationId,
    methodKey: methodName(operationId),
    ifMatchRequired: ifMatch === 1,
    segments: template.segments,
    names: template.names,
    paramNames: new Set(template.names),
  };
}

/** Every operation of the table, precompiled. */
export const OPERATION_SPECS: readonly Operation[] = OPERATIONS.map(
  ([method, path, operationId, ifMatch]) => compileOperation(method, path, operationId, ifMatch)
);
