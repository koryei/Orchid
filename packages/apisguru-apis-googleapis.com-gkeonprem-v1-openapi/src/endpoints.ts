/**
 * Static endpoint manifest for the Anthos On-Prem API (gkeonprem v1).
 *
 * Every `(METHOD, path)` pair declared in the OpenAPI document appears exactly
 * once here, so the SDK and the MCP server share one source of parity truth.
 */

/** One OpenAPI operation: HTTP method, path template and operation id. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined by the gkeonprem v1 OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.operations.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.patch",
  },
  {
    method: "GET",
    path: "/v1/{name}/locations",
    operationId: "gkeonprem.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.operations.list",
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "gkeonprem.projects.locations.operations.cancel",
  },
  {
    method: "DELETE",
    path: "/v1/{name}:unenroll",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.unenroll",
  },
  {
    method: "GET",
    path: "/v1/{parent}/bareMetalAdminClusters",
    operationId: "gkeonprem.projects.locations.bareMetalAdminClusters.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/bareMetalAdminClusters",
    operationId: "gkeonprem.projects.locations.bareMetalAdminClusters.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/bareMetalAdminClusters:enroll",
    operationId: "gkeonprem.projects.locations.bareMetalAdminClusters.enroll",
  },
  {
    method: "POST",
    path: "/v1/{parent}/bareMetalAdminClusters:queryVersionConfig",
    operationId: "gkeonprem.projects.locations.bareMetalAdminClusters.queryVersionConfig",
  },
  {
    method: "GET",
    path: "/v1/{parent}/bareMetalClusters",
    operationId: "gkeonprem.projects.locations.bareMetalClusters.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/bareMetalClusters",
    operationId: "gkeonprem.projects.locations.bareMetalClusters.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/bareMetalClusters:enroll",
    operationId: "gkeonprem.projects.locations.bareMetalClusters.enroll",
  },
  {
    method: "POST",
    path: "/v1/{parent}/bareMetalClusters:queryVersionConfig",
    operationId: "gkeonprem.projects.locations.bareMetalClusters.queryVersionConfig",
  },
  {
    method: "GET",
    path: "/v1/{parent}/bareMetalNodePools",
    operationId: "gkeonprem.projects.locations.bareMetalClusters.bareMetalNodePools.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/bareMetalNodePools",
    operationId: "gkeonprem.projects.locations.bareMetalClusters.bareMetalNodePools.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/bareMetalNodePools:enroll",
    operationId: "gkeonprem.projects.locations.bareMetalClusters.bareMetalNodePools.enroll",
  },
  {
    method: "GET",
    path: "/v1/{parent}/vmwareAdminClusters",
    operationId: "gkeonprem.projects.locations.vmwareAdminClusters.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/vmwareAdminClusters:enroll",
    operationId: "gkeonprem.projects.locations.vmwareAdminClusters.enroll",
  },
  {
    method: "GET",
    path: "/v1/{parent}/vmwareClusters",
    operationId: "gkeonprem.projects.locations.vmwareClusters.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/vmwareClusters",
    operationId: "gkeonprem.projects.locations.vmwareClusters.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/vmwareClusters:enroll",
    operationId: "gkeonprem.projects.locations.vmwareClusters.enroll",
  },
  {
    method: "POST",
    path: "/v1/{parent}/vmwareClusters:queryVersionConfig",
    operationId: "gkeonprem.projects.locations.vmwareClusters.queryVersionConfig",
  },
  {
    method: "GET",
    path: "/v1/{parent}/vmwareNodePools",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/vmwareNodePools",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/vmwareNodePools:enroll",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.enroll",
  },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "gkeonprem.projects.locations.vmwareClusters.vmwareNodePools.testIamPermissions",
  },
];

/** Path template -> the path parameter names it requires. */
export function pathParamsOf(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
