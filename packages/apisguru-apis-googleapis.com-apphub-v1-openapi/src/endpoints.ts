/**
 * Compact operation table for the App Hub API.
 *
 * Each row is `[METHOD, path template, operation name, flags]` where flags are
 * `B` = takes a request body, `C` = has a create identifier, `L` = list paging,
 * `M` = update mask, `R` = request id.
 *
 * The operation name is the operationId suffix and doubles as the MCP tool
 * name; the SDK method is its camelCase form.
 */
export type Row = readonly [method: string, path: string, name: string, flags: string];

export const ROWS: readonly Row[] = [
  ["DELETE", "/v1/{name}", "delete_service_project_attachment", "R"],
  ["GET", "/v1/{name}", "get_service_project_attachment", ""],
  ["PATCH", "/v1/{name}", "patch_workload", "BM"],
  ["GET", "/v1/{name}/locations", "list_locations", "L"],
  ["GET", "/v1/{name}/operations", "list_operations", "L"],
  ["POST", "/v1/{name}:cancel", "cancel_operation", "B"],
  ["POST", "/v1/{name}:detachServiceProjectAttachment", "detach_service_project_attachment", "B"],
  ["GET", "/v1/{name}:lookupServiceProjectAttachment", "lookup_service_project_attachment", ""],
  ["GET", "/v1/{parent}/applications", "list_applications", "L"],
  ["POST", "/v1/{parent}/applications", "create_application", "BC"],
  ["GET", "/v1/{parent}/discoveredServices", "list_discovered_services", "L"],
  ["GET", "/v1/{parent}/discoveredWorkloads", "list_discovered_workloads", "L"],
  ["GET", "/v1/{parent}/serviceProjectAttachments", "list_service_project_attachments", "L"],
  ["POST", "/v1/{parent}/serviceProjectAttachments", "create_service_project_attachment", "BC"],
  ["GET", "/v1/{parent}/services", "list_services", "L"],
  ["POST", "/v1/{parent}/services", "create_service", "BC"],
  ["GET", "/v1/{parent}/workloads", "list_workloads", "L"],
  ["POST", "/v1/{parent}/workloads", "create_workload", "BC"],
  ["GET", "/v1/{resource}:getIamPolicy", "get_iam_policy", ""],
  ["POST", "/v1/{resource}:setIamPolicy", "set_iam_policy", "B"],
  ["POST", "/v1/{resource}:testIamPermissions", "test_iam_permissions", "B"],
];

/** Path parameter names of a path template, in template order. */
export function templateKeys(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}
