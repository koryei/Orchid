export type Row = readonly [method: string, path: string, operationId: string];

export const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export function fullPath(path: string): string {
  return path.startsWith("/subscriptions") ? path : BASE_PATH + path;
}
